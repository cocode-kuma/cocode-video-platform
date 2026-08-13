import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.ai.director_schema import validate_director_document
from app.ai.v1_migration import migrate_v1_to_v2
from app.services.hyperframes_compiler import audio_timing_issues, camera_target, compile_project, quality_analysis
from app.services import hyperframes_tasks
from app.services.hyperframes_components import COMPONENT_KINDS, render_component
from app.services.hyperframes_effects import EFFECT_CATALOG, MOTION_PRESETS, TRANSITION_TYPES


def v1_document():
    return {"version":1,"meta":{"title":"镜头叙事","topic":"AI","aspect":"16:9","fps":30},"pages":[
        {"id":"p1","index":1,"durationSec":5,"elements":[{"id":"e1","type":"BigTitle","props":{"text":"不是翻页"}},{"id":"e2","type":"TextCard","props":{"text":"而是引导视线"}}],"narration":"页面不应该只是切换。","subtitle":"页面不应该只是切换。"},
        {"id":"p2","index":2,"durationSec":6,"elements":[{"id":"e3","type":"StatNumber","props":{"value":"73%","label":"记忆提升"}},{"id":"e4","type":"BarChart","props":{"text":"观看效果","values":[22,45,73]}}],"narration":"镜头聚焦让关键数字被记住。","subtitle":"镜头聚焦让关键数字被记住。"},
    ]}


class DirectorV2Test(unittest.TestCase):
    def test_v1_migration_is_explicit_and_predictable(self):
        migrated=migrate_v1_to_v2(v1_document());checked=validate_director_document(migrated)
        self.assertEqual(checked["version"],2);self.assertEqual(len(checked["scenes"]),2)
        self.assertEqual(checked["scenes"][0]["shots"][0]["type"],"establishing")
        self.assertEqual(checked["scenes"][1]["targets"][0]["type"],"stat")
        self.assertEqual(checked["migration"]["sourceVersion"],1)

    def test_normalization_repairs_timing_and_focus(self):
        data=migrate_v1_to_v2(v1_document());data["scenes"][0]["shots"][0]["primaryFocusId"]="missing"
        checked=validate_director_document(data);shot=checked["scenes"][0]["shots"][0]
        self.assertIn(shot["primaryFocusId"],{t["id"] for t in checked["scenes"][0]["targets"]})
        self.assertGreaterEqual(shot["holdSec"],.6)

    def test_camera_target_is_semantic_and_deterministic(self):
        target={"layoutHint":"right"}
        self.assertEqual(camera_target(target,"close",1920,1080,.42),camera_target(target,"close",1920,1080,.42))
        self.assertLess(camera_target(target,"close",1920,1080,.42)["x"],0)

    def test_quality_detects_camera_speed_and_missing_hold(self):
        data=migrate_v1_to_v2(v1_document());shot=data["scenes"][1]["shots"][1]
        shot["camera"]["intensity"]=1;shot["camera"]["moveDurationSec"]=.1;shot["holdSec"]=0
        report=quality_analysis(data);codes={issue["code"] for issue in report["issues"]}
        self.assertIn("camera_too_fast",codes);self.assertIn("missing_hold",codes);self.assertFalse(report["passed"])

    def test_compiler_creates_complete_hyperframes_project_and_partial_recompile(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()))
        with tempfile.TemporaryDirectory() as temp, patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            project="test-project";result=compile_project(project,doc)
            root=Path(result["projectDir"]);self.assertTrue((root/"DESIGN.md").exists());self.assertTrue((root/"director.json").exists())
            self.assertEqual(len(list((root/"compositions").glob("*.html"))),2)
            html=(root/"index.html").read_text(encoding="utf8");self.assertIn('window.__timelines["main"]',html);self.assertNotIn("Math.random",html);self.assertNotIn("repeat:-1",html)
            first=root/"compositions"/f"{doc['scenes'][0]['id']}.html";second=root/"compositions"/f"{doc['scenes'][1]['id']}.html";old=second.stat().st_mtime_ns
            compile_project(project,doc,affected_scene_ids={doc["scenes"][0]["id"]});self.assertEqual(old,second.stat().st_mtime_ns);self.assertTrue(first.exists())

    def test_caption_style_is_strict_and_compiled(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()))
        doc["audioPlan"]["captionStyle"].update({"color":"#FFD748","size":44,"position":"top"})
        with tempfile.TemporaryDirectory() as temp, patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            result=compile_project("caption-project",doc);html=(Path(result["projectDir"])/"compositions"/f"{doc['scenes'][0]['id']}.html").read_text(encoding="utf8")
            self.assertIn("#FFD748",html);self.assertIn("font-size:44px",html);self.assertIn("top:80px",html)

    def test_static_animation_gate_rejects_nondeterminism_and_unregistered_timeline(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);(root/"compositions").mkdir();(root/"index.html").write_text("<script>Math.random();gsap.timeline({paused:true})</script>",encoding="utf8")
            report=hyperframes_tasks._static_animation_scan(root)
            self.assertFalse(report["ok"]);self.assertIn("nondeterministic",report["issues"]);self.assertIn("timeline_unregistered",report["issues"])

    def test_render_task_can_be_cancelled_before_execution(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()))
        with tempfile.TemporaryDirectory() as temp, patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)), patch("app.services.hyperframes_tasks.MEDIA_DIR",Path(temp)), patch("app.services.hyperframes_tasks._EXECUTOR.submit"):
            compile_project("cancel-project",doc);task=hyperframes_tasks.create_render("cancel-project","draft")
            cancelled=hyperframes_tasks.cancel(task["id"]);self.assertEqual(cancelled["status"],"cancelled");self.assertTrue(cancelled["cancelled"])

    def test_every_legacy_component_has_hyperframes_renderer(self):
        expected={"BigTitle","BulletList","Quote","TextCard","IconHeader","NumberedList","Callout","StatNumber","BarChart","LineChart","PieChart","ProgressBar","ProgressRing","ComparisonTable","IconCards","ImageDisplay","Timeline","CarouselCards","FeatureGrid","TagCloud","TwoColumn","FullBleedBg","CardGrid","Dashboard","Divider","AnimatedScene","ParticleField","TextReveal","WaveBackground"}
        self.assertEqual(COMPONENT_KINDS,expected)
        for component in expected:self.assertTrue(render_component(component,{"text":"验证","items":["一"],"values":[1],"metrics":[{"value":1}]}))

    def test_ai_authored_hyperframes_and_follow_camera_compile(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()));scene=doc["scenes"][0];ids=[t["id"] for t in scene["targets"]]
        scene["hyperframes"]={"html":"".join(f'<section data-visual-target="{i}" id="{i}">视觉目标</section>' for i in ids),"css":"section{position:relative}","gsap":f'tl.from("#{ids[0]}",{{opacity:0,duration:.3}},0);'}
        shot=scene["shots"][1];shot.update({"type":"follow","targetMotion":"lateral_explore","focusReason":"旁白正在解释关键视觉目标","audienceIntent":"跟随移动目标理解空间关系","semanticTrigger":"说到移动和关联时"})
        doc=validate_director_document(doc)
        with tempfile.TemporaryDirectory() as temp,patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            result=compile_project("authored",doc);html=(Path(result["projectDir"])/"compositions"/f"{scene['id']}.html").read_text(encoding="utf8")
            self.assertIn("视觉目标",html);self.assertIn("case'follow'",html);self.assertIn("getBoundingClientRect",html);self.assertIn("lateral_explore",html)

    def test_hyperframes_effect_catalog_is_schema_safe_and_compiled(self):
        self.assertEqual({x["id"] for x in EFFECT_CATALOG["transitions"]}, set(TRANSITION_TYPES))
        self.assertEqual({x["id"] for x in EFFECT_CATALOG["motions"]}, set(MOTION_PRESETS))
        doc=validate_director_document(migrate_v1_to_v2(v1_document()));first=doc["scenes"][0]
        first["transitionOut"].update({"type":"grid_dissolve","reason":"数据章节切换需要技术语义","role":"accent"})
        first["targets"][0].update({"motionPreset":"type_reveal","motionReason":"标题字距收束建立开场层级"})
        first["hyperframes"]=None;doc=validate_director_document(doc)
        with tempfile.TemporaryDirectory() as temp,patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            result=compile_project("effects",doc);root=Path(result["projectDir"])
            main=(root/"index.html").read_text(encoding="utf8");scene=(root/"compositions"/f"{first['id']}.html").read_text(encoding="utf8")
            self.assertIn("hf-grid-dissolve",main);self.assertIn('from:"center"',main);self.assertIn("scaleX",scene)
            second=doc["scenes"][1]["id"]
            self.assertIn(f'#clip-{second}{{opacity:0}}',main)
            self.assertIn(f'id="clip-{second}" class="scene-clip" style="opacity:0"',main)

    def test_ai_authored_scene_entrance_has_single_owner(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()));scene=doc["scenes"][0];ids=[x["id"] for x in scene["targets"]]
        scene["targets"][0].update({"motionPreset":"type_reveal","motionReason":"标题需要字距收束"})
        scene["targets"][1].update({"motionPreset":"scale_reveal","motionReason":"次级信息以尺度建立"})
        scene["hyperframes"]={"html":"".join(f'<section id="{x}" data-visual-target="{x}">目标</section>' for x in ids),"css":"section{position:relative}","gsap":f'tl.from("#{ids[1]}",{{opacity:0,duration:.3}},.2);'}
        doc=validate_director_document(doc)
        with tempfile.TemporaryDirectory() as temp,patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            result=compile_project("preset-authored",doc);html=(Path(result["projectDir"])/"compositions"/f"{scene['id']}.html").read_text(encoding="utf8")
            self.assertEqual(html.count(f'tl.from(\"#{ids[0]}\"'),0)
            self.assertEqual(html.count(f'tl.from(\"#{ids[1]}\"'),1)

    def test_runtime_scene_build_is_clustered_in_one_short_window(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()));scene=doc["scenes"][0]
        scene["hyperframes"]={"html":"".join(f'<section id="{x["id"]}" data-visual-target="{x["id"]}">目标</section>' for x in scene["targets"]),"css":"section{position:relative}","gsap":""}
        doc=validate_director_document(doc)
        with tempfile.TemporaryDirectory() as temp,patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            result=compile_project("clustered-build",doc);html=(Path(result["projectDir"])/"compositions"/f"{scene['id']}.html").read_text(encoding="utf8")
            starts=[float(value) for value in __import__("re").findall(r'tl\.from\("#[^"]+",\{[^}]+\},(0\.\d+)\);',html)]
            self.assertEqual(len(starts),len(scene["targets"]))
            self.assertLessEqual(max(starts)-min(starts),.18)
            self.assertLess(max(starts),.22)

    def test_quality_rejects_double_and_waterfall_scene_builds(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()));scene=doc["scenes"][0];ids=[x["id"] for x in scene["targets"]]
        scene["hyperframes"]={"html":"".join(f'<section id="{x}" data-visual-target="{x}">目标</section>' for x in ids),"css":"section{position:relative}","gsap":f"tl.from('#{ids[0]}',{{opacity:0}},.2);tl.from('#{ids[1]}',{{opacity:0,stagger:.12}},.4);"}
        report=quality_analysis(validate_director_document(doc));codes={issue["code"] for issue in report["issues"]}
        self.assertIn("multiple_scene_entrances",codes)
        self.assertIn("waterfall_scene_build",codes)
        self.assertFalse(report["passed"])

    def test_internal_semantic_animations_do_not_count_as_scene_entrances(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()));scene=doc["scenes"][0];ids=[x["id"] for x in scene["targets"]]
        scene["hyperframes"]={"html":"".join(f'<section id="{x}" data-visual-target="{x}"><i></i></section>' for x in ids),"css":"section{position:relative}","gsap":f"tl.from('#{ids[0]} i',{{scaleX:0}},1.65);tl.to('#{ids[1]} i',{{opacity:1}},3.2);"}
        report=quality_analysis(validate_director_document(doc));codes={issue["code"] for issue in report["issues"]}
        self.assertNotIn("multiple_scene_entrances",codes)
        self.assertNotIn("waterfall_scene_build",codes)

    def test_shot_visuals_lead_semantic_point_without_moving_captions(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()));scene=doc["scenes"][0];shot=scene["shots"][1]
        shot["anticipationSec"]=.4
        scene["hyperframes"]={"html":"".join(f'<section id="{x["id"]}" data-visual-target="{x["id"]}"><i></i></section>' for x in scene["targets"]),"css":"section{position:relative}","gsap":f"tl.to('#{scene['targets'][0]['id']} i',{{scaleX:1}},semanticAt('{shot['id']}'));"}
        doc=validate_director_document(doc)
        with tempfile.TemporaryDirectory() as temp,patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            result=compile_project("semantic-lead",doc);html=(Path(result["projectDir"])/"compositions"/f"{scene['id']}.html").read_text(encoding="utf8")
            self.assertIn(f'addShot(tl,',html);self.assertIn(f',{shot["startSec"]-.4}',html)
            caption=scene["captions"][0];self.assertIn(f'}},{caption["startSec"]})',html)
            self.assertIn(f"semanticAt('{shot['id']}')",html)

    def test_audio_timing_gate_detects_truncation(self):
        doc=validate_director_document(migrate_v1_to_v2(v1_document()))
        with tempfile.TemporaryDirectory() as temp,patch("app.services.hyperframes_compiler.MEDIA_DIR",Path(temp)):
            compile_project("audio-gate",doc);audio=Path(temp)/"audio-gate"/f"narration-{doc['scenes'][0]['id']}.wav";audio.parent.mkdir(parents=True,exist_ok=True)
            from app.services.hyperframes_compiler import _write_silence_wav
            _write_silence_wav(audio,20)
            self.assertEqual(audio_timing_issues("audio-gate",doc)[0]["code"],"narration_truncated")


if __name__=="__main__":unittest.main()

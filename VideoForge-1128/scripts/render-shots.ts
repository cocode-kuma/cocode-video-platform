import {resolve} from 'node:path'
import {exportShots} from './export-shots.js'
if(!process.argv[2])throw Error('请指定分镜工程目录')
console.log(await exportShots(resolve(process.argv[2]),new AbortController().signal))

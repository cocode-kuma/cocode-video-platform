interface Props { name: 'spark' | 'tool' | 'check' | 'wait' | 'error' | 'send' | 'stop' | 'panel' | 'play' | 'history'; size?: number }

const paths: Record<Props['name'], string> = {
  spark: 'M12 2l1.45 5.55L19 9l-5.55 1.45L12 16l-1.45-5.55L5 9l5.55-1.45L12 2Zm-6 12 .8 3.2L10 18l-3.2.8L6 22l-.8-3.2L2 18l3.2-.8L6 14Zm12-1 .7 2.3L21 16l-2.3.7L18 19l-.7-2.3L15 16l2.3-.7L18 13Z',
  tool: 'M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 0 0 6.4-6.4l-3 3-3-3 3-3Z',
  check: 'm5 12 4 4L19 6', wait: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  error: 'M12 8v5m0 3v.01M4.2 20h15.6L12 3 4.2 20Z', send: 'm4 4 16 8-16 8 3-8-3-8Zm3 8h13',
  stop: 'M7 7h10v10H7z', panel: 'M4 5h16v14H4V5Zm10 0v14', play: 'm9 7 8 5-8 5V7Z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-2v6l4 2',
}

export default function AgentIcon({ name, size = 18 }: Props) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'spark' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

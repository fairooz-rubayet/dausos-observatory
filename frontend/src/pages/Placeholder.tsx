type Props = { title: string; note: string }
export default function Placeholder({ title, note }: Props) {
  return (
    <div>
      <h1 className="text-2xl font-semibold mb-2">{title}</h1>
      <div className="bg-panel border border-line rounded p-5 text-muted max-w-3xl">
        <div className="text-warn mono text-sm mb-2">NOT YET IMPLEMENTED</div>
        <p>{note}</p>
      </div>
    </div>
  )
}

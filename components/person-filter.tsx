export function PersonFilter({
  name,
  count,
  total,
  onClear,
}: {
  name: string
  count: number
  total: number
  onClear: () => void
}) {
  return (
    <div className="person-filter" data-person-filter="" role="status">
      <p className="person-filter__line">
        {name}&apos;s plans · {count} of {total}
      </p>
      <button type="button" className="person-filter__clear" onClick={onClear}>
        Show everyone
      </button>
    </div>
  )
}

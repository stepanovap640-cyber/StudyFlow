import { Button } from '@radix-ui/themes'
import { FILTERS } from '../utils/tasks'

export default function FilterBar({ filter, counts, onChange, firstButtonRef }) {
  return (
    <div className="filter-bar" role="group" aria-label="Фильтр задач по статусу">
      {FILTERS.map(({ value, label }) => {
        const isActive = filter === value

        return (
          <Button variant={isActive ? 'soft' : 'outline'} color={isActive ? 'violet' : 'gray'}
            key={value}
            ref={value === 'all' ? firstButtonRef : undefined}
            type="button"
            className={`filter-button${
              isActive ? ' filter-button--active' : ''
            }`}
            aria-pressed={isActive}
            onClick={() => onChange(value)}
          >
            {label} ({counts[value]})
          </Button>
        )
      })}
    </div>
  )
}

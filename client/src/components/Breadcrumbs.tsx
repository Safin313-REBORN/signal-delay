import { ScreenId, useGameStore } from '../store/gameStore';

interface Crumb {
  label: string;
  href: string;
  screen?: ScreenId;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <nav aria-label="Breadcrumb" className="mono" style={{ fontSize: 11, marginBottom: 12 }}>
      <ol
        style={{
          listStyle: 'none',
          padding: 0,
          margin: 0,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          alignItems: 'center',
        }}
      >
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={item.href} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {idx > 0 && <span aria-hidden="true">/</span>}
              {isLast || !item.screen ? (
                <span aria-current={isLast ? 'page' : undefined} style={{ fontWeight: 600 }}>
                  {item.label}
                </span>
              ) : (
                <a
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    if (item.screen) setScreen(item.screen);
                  }}
                  style={{
                    color: 'var(--color-ink)',
                    textDecoration: 'underline',
                  }}
                >
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

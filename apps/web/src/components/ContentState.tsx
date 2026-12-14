type ContentStateProps = {
  kind: 'loading' | 'empty' | 'error'
  title?: string
  description?: string
  onRetry?: () => void
  variant?: 'cards' | 'list' | 'detail' | 'compact'
}

export function ContentState({ kind, title, description, onRetry, variant = 'compact' }: ContentStateProps) {
  if (kind === 'loading') {
    return <div className={`content-state content-state-loading is-${variant}`} role="status" aria-label={title || '콘텐츠를 불러오는 중입니다.'}>
      <span className="sr-only">{title || '콘텐츠를 불러오는 중입니다.'}</span>
      {description && <p className="content-loading-note">{description}</p>}
      {variant === 'cards' ? <div className="content-skeleton-grid">{[0, 1, 2, 3].map(index => <div className="content-skeleton-card" key={index}><span /><i /><i /></div>)}</div>
        : variant === 'list' ? <div className="content-skeleton-list">{[0, 1, 2].map(index => <div key={index}><i /><i /><i /></div>)}</div>
        : variant === 'detail' ? <div className="content-skeleton-detail"><span /><div><i /><i /><i /></div></div>
          : <div className="content-skeleton-lines"><i /><i /><i /></div>}
    </div>
  }

  return <div className={`content-state content-state-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
    <strong>{title || (kind === 'error' ? '정보를 불러오지 못했습니다.' : '표시할 정보가 없습니다.')}</strong>
    {description && <p>{description}</p>}
    {kind === 'error' && onRetry && <button className="ui-button ui-button-secondary" type="button" onClick={onRetry}>다시 시도</button>}
  </div>
}

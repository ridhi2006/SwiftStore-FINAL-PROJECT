import React from 'react';
import { label, rupees } from '../app/state.js';
import { handleImageError } from '../utils/images.js';
export const img = (src,alt,kind='',fallback='🛍️') => (<>
  <span className={"real-image-frame " + (kind)}>
    {src && <img loading="lazy" src={(src)} alt={(alt)} onError={handleImageError} />}
    <span className="image-fallback" hidden={!!src}>{fallback}</span>
  </span>
 </>);

export const status = s => (<>
  <span className={"status status-" + (s.toLowerCase().replaceAll('_','-'))}>
    {label[s] || s}
  </span>
 </>);

export const action = (text,key,extra={},cls='btn btn-primary') => (
  <button key={extra?.['data-category']} type="button" className={cls} data-act={key} {...(extra || {})}>
    {text}
  </button>
);

export const placeholder = (title,desc) => (<>
  <div className="empty-state">
    <div className="empty-illustration">🛍️</div>
    <h3>{title}</h3>
    <p>{desc}</p>
    <a className="btn btn-primary" href="#/home">Browse nearby shops →</a>
  </div>
 </>);

export function priceInfo(amount) {
  const fee = amount >= 499 ? 0 : 29;

  return (<>
    <div className="summary-row">
      <span>Item total</span><b>{rupees(amount)}</b>
    </div>
    <div className="summary-row">
      <span>Delivery charge</span>
      <b>{fee ? rupees(fee) : 'FREE'}</b>
    </div>
    <div className="summary-row total">
      <span>Total amount</span>
      <b>{rupees(amount+fee)}</b>
    </div>
   </>);
}

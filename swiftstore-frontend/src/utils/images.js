export const STORE_PHOTO = 'https://images.pexels.com/photos/264636/pexels-photo-264636.jpeg?auto=compress&cs=tinysrgb&w=1000';
export const MARKET_PHOTO = 'https://images.pexels.com/photos/4198023/pexels-photo-4198023.jpeg?auto=compress&cs=tinysrgb&w=700';
const PRODUCT_PHOTO = 'https://images.pexels.com/photos/1435907/pexels-photo-1435907.jpeg?auto=compress&cs=tinysrgb&w=500';
export function handleImageError(event) {
  const image = event.currentTarget;
  const alternate = image.closest('.product-image') ? PRODUCT_PHOTO : STORE_PHOTO;
  if (!image.dataset.swiftRetried && image.src !== alternate) {
    image.dataset.swiftRetried = 'yes'; image.src = alternate; return;
  }
  const fallback = image.nextElementSibling;
  if (fallback?.classList.contains('image-fallback')) { image.hidden = true; fallback.hidden = false; }
  else image.style.opacity = '0';
}

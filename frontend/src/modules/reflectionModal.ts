// 「工夫したこと」ボタンを押した時に、今のページの上に出すモーダル
import '../reflection.css';
import { REFLECTIONS, type Reflection } from './reflections.ts';

let reflectionModalElement: HTMLDivElement | null = null;

const closeModal = (): void => {
  reflectionModalElement?.remove();
  reflectionModalElement = null;
  document.removeEventListener('keydown', closeOnEscape);
};

function closeOnEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeModal();
}

const openModal = (): void => {
  if (reflectionModalElement) return;
  reflectionModalElement = document.createElement('div');
  reflectionModalElement.className = 'reflection-modal';
  reflectionModalElement.innerHTML = `
    <div class="reflection-modal-content" role="dialog" aria-modal="true" aria-labelledby="reflection-modal-title">
      <h2 id="reflection-modal-title" class="reflection-modal-title">工夫したこと・これからの課題</h2>
      ${REFLECTIONS.map((reflection: Reflection) => `
        <section class="reflection-section">
          <h3>${reflection.title}</h3>
          <div class="reflection-body">${reflection.html}</div>
        </section>
      `).join('')}
      <button type="button" class="reflection-modal-close-btn">閉じる</button>
    </div>
  `;
  (reflectionModalElement.querySelector('.reflection-modal-close-btn') as HTMLButtonElement).addEventListener('click', closeModal);
  // モーダルの外側（暗いところ）を押しても閉じる
  reflectionModalElement.addEventListener('click', (clickEvent: MouseEvent) => {
    if (clickEvent.target === reflectionModalElement) closeModal();
  });
  document.addEventListener('keydown', closeOnEscape);
  document.body.append(reflectionModalElement);
  (reflectionModalElement.querySelector('.reflection-modal-close-btn') as HTMLButtonElement).focus();
};

/** ボタンを押したら「工夫したこと」モーダルを開くようにする */
export function setupReflectionButton(button: HTMLElement | null): void {
  button?.addEventListener('click', openModal);
}

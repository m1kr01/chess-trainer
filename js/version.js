export function versionCheck(view) {
  const button = view.querySelector('#update'), status = view.querySelector('#versionStatus');
  button.onclick = async () => {
    button.disabled = true;
    status.textContent = 'Проверяю…';
    try {
      const r = await fetch('index.html?check-version', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
      const latest = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('meta[name=build]')?.content;
      if (!r.ok || !/^[a-f0-9]{12}$/.test(latest)) throw Error();
      if (latest === document.querySelector('meta[name=build]').content) {
        status.textContent = 'У тебя последняя версия.';
        return;
      }
      status.textContent = 'Есть новая версия. Загружаю…';
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) {
        await reg.update();
        const worker = reg.installing || reg.waiting;
        if (worker) await new Promise((resolve, reject) => {
          worker.onstatechange = () => {
            if (worker.state === 'activated') resolve();
            if (worker.state === 'redundant') reject();
          };
        });
      }
      status.textContent = 'Доступна версия ' + latest + '.';
      button.textContent = 'Открыть обновление';
      button.onclick = () => location.reload();
    } catch { status.textContent = 'Не удалось проверить обновление. Проверь интернет и попробуй ещё раз.'; }
    finally { button.disabled = false; }
  };
}

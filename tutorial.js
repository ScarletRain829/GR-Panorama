'use strict';
(() => {
  const demo = document.querySelector('.shoot-demo');
  if (!demo) return;
  const buttons = Array.from(demo.querySelectorAll('[data-shot]'));
  const caption = document.getElementById('shot-caption');
  const play = document.getElementById('play-shots');
  const captions = [
    ['① 拍第一张。', ' 从风景的一侧开始，端平相机，给上下边缘多留一点裁剪空间。'],
    ['② 原地向右转一点，停稳再拍。', ' 保留上一张约 40% 的画面；斜线区域里的景物，在两张照片中都要拍到。'],
    ['③ 继续同方向，拍第三张。', ' 再与第二张保留约 40% 的重叠。保持高度、焦距和曝光一致，直到覆盖想拍的风景。']
  ];
  let step = 0, timer = null;
  function stop() {
    clearTimeout(timer); timer = null;
    play.textContent = '播放拍摄示范';
  }
  function show(index) {
    step = index;
    demo.dataset.step = String(index);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const lead = document.createElement('strong'); lead.textContent = captions[index][0];
    caption.replaceChildren(lead, document.createTextNode(captions[index][1]));
  }
  function advance() {
    if (step === 2) { stop(); return; }
    show(step + 1);
    timer = setTimeout(advance, 3200);
  }
  buttons.forEach(button => button.addEventListener('click', () => { stop(); show(Number(button.dataset.shot)); }));
  play.addEventListener('click', () => {
    if (timer !== null) { stop(); return; }
    show(0); play.textContent = '暂停示范'; timer = setTimeout(advance, 3200);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.getElementById('go').addEventListener('click', stop);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => { if (!entries[0].isIntersecting) stop(); });
    observer.observe(demo);
  }
})();

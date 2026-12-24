import {pack} from './pack.mjs'

await pack('src/title-gallery.mjs','dist/标题十选一.html',`<main>
  <aside>
    <div id="preview" title="课堂已暂停，方便对比标题"></div>
    <div id="active" aria-live="polite"></div>
  </aside>
  <section>
    <header>
      <div><small>熊熊小学　/　可爱风标题</small><h1>圣诞联欢会</h1></div>
      <div class="actions"><button id="original" aria-pressed="false">看原版</button><button id="save">保存总览</button></div>
    </header>
    <p>点选下方样式看上屏效果。游戏里可在「设置 → 标题样式」切换。</p>
    <div id="samples" aria-label="十款标题"></div>
  </section>
</main>`,'src/title-gallery.css')

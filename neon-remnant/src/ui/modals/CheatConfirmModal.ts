import { MODAL_CONFIRM_GUARD_MS, escapeHtml, type OverlayHost } from './modalHelpers';

// ============================================================================
// NEON REMNANT v1.0.0 — Built-in Cheat Mode ("菜就多练") Confirmation Modals
// ============================================================================

export function showCheatEnableConfirm(
  host: OverlayHost,
  onConfirm: () => void,
  onCancel: () => void,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  let focusedIdx = 0; // 0 = confirm, 1 = cancel
  let fired = false;

  host.activate(`
    <div class="nr-backdrop">
      <div class="nr-panel nr-panel--cheat-confirm" role="dialog" aria-modal="true" aria-labelledby="nr-cheat-title">
        <div class="nr-cheat-banner">
          <div class="nr-kicker nr-cheat-kicker">ASSIST PROTOCOL // 辅助作弊确认</div>
          <div id="nr-cheat-title" class="nr-cheat-headline">菜就多练</div>
          <div class="nr-cheat-sub">开启官方内置爽局模式 · 全神装构筑 + 致命 1 HP 锁血</div>
        </div>

        <div class="nr-cheat-list">
          <div class="nr-cheat-item">
            <span class="nr-cheat-dot nr-cheat-dot--cyan">◆</span>
            <span>立即解锁全机动能力、全部 <strong>28 枚核心芯片满层</strong>、<strong>4 大双芯共鸣</strong>、全部武器重铸词条、双武器 <strong>Lv.5</strong> 与三阶满月蓄力奥义（局内补给碎片 9999）。</span>
          </div>
          <div class="nr-cheat-item">
            <span class="nr-cheat-dot nr-cheat-dot--amber">◆</span>
            <span>受到任何敌机、Boss、激光或地形致命伤害时，强制锁定 <strong>1 HP 不会死亡</strong> 并保留受击无敌帧。</span>
          </div>
          <div class="nr-cheat-item nr-cheat-item--warn">
            <span class="nr-cheat-dot nr-cheat-dot--danger">!</span>
            <span><strong>代价</strong>：本局无法获得任何局外加密碎片（结算入账 <strong>◆ 0</strong>），也不会刷新最高章节、最深层数、超频通关等永久荣誉纪录；若在局内中途关闭作弊模式，必须<strong>立即结束当前这一轮游戏</strong>并返回休眠舱。</span>
          </div>
        </div>

        <div class="nr-cheat-actions">
          <button type="button" class="nr-btn nr-btn--cheat-confirm" data-cheat-btn="confirm">
            <span>承认手残，开启爽局</span>
            <span class="nr-key nr-pc-hint" style="border-color:#05070c;color:#05070c;background:rgba(5,7,12,0.14)">ENTER / A</span>
          </button>
          <button type="button" class="nr-btn nr-btn--ghost" data-cheat-btn="cancel">
            <span>算了，再练练</span>
            <span class="nr-key nr-pc-hint">ESC / B</span>
          </button>
        </div>
      </div>
    </div>
  `);

  bindTwoButtonDialog(host, openedAt, () => fired, (v) => { fired = v; }, () => focusedIdx, (i) => { focusedIdx = i; }, onConfirm, onCancel, '[data-cheat-btn]');
}

export function showCheatDisableConfirm(
  host: OverlayHost,
  onConfirm: () => void,
  onCancel: () => void,
): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  let focusedIdx = 1; // Default focus on safe cancel to prevent accidental run abort
  let fired = false;

  host.activate(`
    <div class="nr-backdrop">
      <div class="nr-panel nr-panel--danger nr-panel--cheat-confirm" role="dialog" aria-modal="true" aria-labelledby="nr-cheat-off-title">
        <div class="nr-cheat-banner">
          <div class="nr-kicker" style="color:#ff2a85;">RUN TERMINATION WARNING // 局内关闭作弊确认</div>
          <div id="nr-cheat-off-title" class="nr-title" style="color:#ff2a85;">关闭作弊模式并结束本轮远征？</div>
        </div>

        <div class="nr-cheat-list">
          <div class="nr-cheat-item nr-cheat-item--warn">
            <span class="nr-cheat-dot nr-cheat-dot--danger">!</span>
            <span>${escapeHtml('局内关闭作弊模式将立即结束当前这一轮游戏并返回休眠舱（本局不结算局外碎片），是否确认关闭？')}</span>
          </div>
        </div>

        <div class="nr-cheat-actions">
          <button type="button" class="nr-btn nr-btn--danger" data-cheat-btn="confirm">
            <span>确认关闭并结束本局</span>
          </button>
          <button type="button" class="nr-btn nr-btn--ghost" data-cheat-btn="cancel">
            <span>保持开启，返回设置</span>
            <span class="nr-key nr-pc-hint">ESC / B</span>
          </button>
        </div>
      </div>
    </div>
  `);

  bindTwoButtonDialog(host, openedAt, () => fired, (v) => { fired = v; }, () => focusedIdx, (i) => { focusedIdx = i; }, onConfirm, onCancel, '[data-cheat-btn]');
}

function bindTwoButtonDialog(
  host: OverlayHost,
  openedAt: number,
  getFired: () => boolean,
  setFired: (v: boolean) => void,
  getFocus: () => number,
  setFocus: (i: number) => void,
  onConfirm: () => void,
  onCancel: () => void,
  selector: string,
): void {
  const btns = Array.from(host.container.querySelectorAll<HTMLButtonElement>(selector));
  const syncFocus = (): void => {
    const idx = getFocus();
    for (let i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle('gamepad-focus', i === idx);
    }
  };
  syncFocus();

  const fireConfirm = (): void => {
    if (getFired()) return;
    setFired(true);
    host.emitConfirm('default');
    onConfirm();
  };
  const fireCancel = (): void => {
    if (getFired()) return;
    setFired(true);
    host.emitClick(0.92);
    onCancel();
  };

  btns.forEach((btn, idx) => {
    const kind = btn.dataset.cheatBtn;
    btn.addEventListener('mouseenter', () => {
      setFocus(idx);
      syncFocus();
    });
    btn.addEventListener('click', () => {
      if (kind === 'confirm') fireConfirm();
      else fireCancel();
    });
  });

  host.setKeyHandler((e) => {
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      fireCancel();
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      e.stopPropagation();
      const next = (getFocus() + 1) % Math.max(1, btns.length);
      setFocus(next);
      syncFocus();
      host.emitNav(next);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - openedAt < 140) return;
      const activeKind = btns[getFocus()]?.dataset.cheatBtn;
      if (activeKind === 'confirm') fireConfirm();
      else fireCancel();
    }
  });

  host.setNavHandler((nav) => {
    if (nav.cancel || nav.pause) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      fireCancel();
      return;
    }
    if (nav.left || nav.right || nav.up || nav.down) {
      const next = (getFocus() + 1) % Math.max(1, btns.length);
      setFocus(next);
      syncFocus();
      host.emitNav(next);
      return;
    }
    if (nav.confirm) {
      if (performance.now() - openedAt < MODAL_CONFIRM_GUARD_MS) return;
      const activeKind = btns[getFocus()]?.dataset.cheatBtn;
      if (activeKind === 'confirm') fireConfirm();
      else fireCancel();
    }
  });
}

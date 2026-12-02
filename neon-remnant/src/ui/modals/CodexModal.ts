import {
  ALL_ENEMY_TYPES,
  BIOME_DEFS,
  ENEMY_CODEX_META,
  ENEMY_STATS,
  WEAPON_BALANCE,
} from '../../core/Config';
import type {
  BiomeId,
  CodexViewContext,
  EnemyType,
  RelicDef,
} from '../../types/game';
import {
  escapeHtml,
  getActRoman,
  getRarityLabel,
  renderRelicSvg,
  type OverlayHost,
} from './modalHelpers';

export function showCodex(host: OverlayHost, ctx: CodexViewContext, onClose: () => void): void {
  host.clearOverlayCleanups();
  const openedAt = performance.now();
  let activeTab: 'enemies' | 'relics' = 'enemies';
  let enemyFilter: 'all' | BiomeId | 'boss' = 'all';
  let closed = false;

  const codexData = ctx.saveData.codex ?? {
    enemyKills: {},
    discoveredEnemies: [],
    discoveredRelics: [],
    discoveredSynergies: [],
  };
  const discoveredEnemies = new Set<EnemyType>(codexData.discoveredEnemies ?? []);
  const discoveredRelics = new Set<string>(codexData.discoveredRelics ?? []);
  const discoveredSynergies = new Set<string>(codexData.discoveredSynergies ?? []);
  const enemyKills = codexData.enemyKills ?? {};

  // Count enemies with >= 1 kill as discovered too
  for (const t of ALL_ENEMY_TYPES) {
    if ((enemyKills[t] ?? 0) > 0) {
      discoveredEnemies.add(t);
    }
  }

  const relicById = new Map<string, RelicDef>(ctx.allRelics.map((r) => [r.id, r]));

  const triggerClose = (): void => {
    if (closed) return;
    closed = true;
    host.emitClick(0.95);
    onClose();
  };

  const renderCodex = (): void => {
    if (closed) return;
    const totalEnemies = ALL_ENEMY_TYPES.length;
    const totalRelics = ctx.allRelics.length;
    const totalSynergies = ctx.allSynergies.length;

    let contentHtml = '';

    if (activeTab === 'enemies') {
      const filtered = ALL_ENEMY_TYPES.filter((t) => {
        const meta = ENEMY_CODEX_META[t];
        if (enemyFilter === 'all') return true;
        if (enemyFilter === 'boss') return meta.isBoss;
        return meta.biome === enemyFilter;
      });

      const filterButtons: Array<{ id: 'all' | BiomeId | 'boss'; label: string }> = [
        { id: 'all', label: `全部 (${totalEnemies})` },
        { id: 'wasteland', label: 'ACT I 废土' },
        { id: 'refinery', label: 'ACT II 精炼厂' },
        { id: 'spire', label: 'ACT III 天穹塔' },
        { id: 'boss', label: '首领 BOSS (3)' },
      ];

      const cardsHtml = filtered
        .map((t) => {
          const meta = ENEMY_CODEX_META[t];
          const stats = ENEMY_STATS[t];
          const biomeDef = BIOME_DEFS[meta.biome];
          const kills = enemyKills[t] ?? 0;
          const known = discoveredEnemies.has(t);
          const portraitSrc = ctx.getEnemyPortrait(t);
          const accent = meta.isBoss ? '#ff2a85' : biomeDef.accentColor;

          const portraitHtml = portraitSrc
            ? `<img src="${escapeHtml(portraitSrc)}" class="nr-codex-portrait" style="image-rendering:pixelated" alt="${escapeHtml(meta.title)}" />`
            : `<span style="color:${escapeHtml(accent)};font-weight:800;font-size:16px;">${meta.isBoss ? '★' : '◈'}</span>`;

          return `
            <div class="nr-codex-card ${known ? '' : 'nr-codex-card--undiscovered'}" style="--codex-accent:${escapeHtml(accent)}">
              <div class="nr-codex-portrait-box">${portraitHtml}</div>
              <div class="nr-codex-body">
                <div class="nr-codex-head">
                  <span class="nr-codex-name">${escapeHtml(meta.title)}</span>
                  <span style="font-size:10px;color:${known ? '#b8ff00' : '#7f8fa6'};font-weight:700;">
                    ${known ? `✓ 击杀 ${kills}` : '○ 待遭遇'}
                  </span>
                </div>
                <div class="nr-codex-meta">
                  <span class="nr-codex-badge">${escapeHtml(getActRoman(biomeDef.act))}</span>
                  ${meta.isBoss ? '<span class="nr-codex-badge nr-codex-badge--boss">BOSS</span>' : ''}
                  <span style="color:#7f8fa6">${escapeHtml(meta.codename)}</span>
                  <span style="color:#ff85bc;font-weight:700;">HP ${stats.hp}</span>
                  <span style="color:#ffd859;font-weight:700;">韧性 ${stats.poise}</span>
                </div>
                <div class="nr-codex-desc">${escapeHtml(meta.description)}</div>
                <div class="nr-codex-tip">破招弱点：${escapeHtml(meta.tacticalTip)}</div>
              </div>
            </div>
          `;
        })
        .join('');

      contentHtml = `
        <div class="nr-codex-filters">
          ${filterButtons
            .map(
              (f) => `
                <button
                  type="button"
                  class="nr-btn nr-btn--sm ${enemyFilter === f.id ? 'nr-btn--amber' : 'nr-btn--ghost'}"
                  data-codex-filter="${f.id}"
                >${escapeHtml(f.label)}</button>
              `,
            )
            .join('')}
        </div>
        <div class="nr-codex-grid">${cardsHtml}</div>
      `;
    } else {
      const synergiesHtml = ctx.allSynergies
        .map((syn) => {
          const known = discoveredSynergies.has(syn.id);
          const r1 = relicById.get(syn.requiredRelics[0]);
          const r2 = relicById.get(syn.requiredRelics[1]);
          const name1 = r1?.name ?? syn.requiredRelics[0];
          const name2 = r2?.name ?? syn.requiredRelics[1];
          return `
            <div class="nr-synergy-card">
              <div class="nr-codex-head">
                <span class="nr-codex-name" style="color:#ffd859">★ ${escapeHtml(syn.name)}</span>
                <span style="font-size:10px;color:${known ? '#b8ff00' : '#9eb0c9'};font-weight:700;">
                  ${known ? '✓ 已触发共鸣' : '○ 待解锁'}
                </span>
              </div>
              <div class="nr-codex-meta">
                <span class="nr-key" style="border-color:#ffd859;color:#ffd859;background:rgba(255,216,89,0.14)">${escapeHtml(name1)}</span>
                <span style="color:#ffd859;font-weight:800;">+</span>
                <span class="nr-key" style="border-color:#ffd859;color:#ffd859;background:rgba(255,216,89,0.14)">${escapeHtml(name2)}</span>
              </div>
              <div style="font-size:11px;font-weight:700;color:${escapeHtml(syn.accentColor)};">${escapeHtml(syn.shortEffect)}</div>
              <div class="nr-codex-desc">${escapeHtml(syn.description)}</div>
            </div>
          `;
        })
        .join('');

      const relicsHtml = ctx.allRelics
        .map((relic) => {
          const known = discoveredRelics.has(relic.id);
          return `
            <div class="nr-relic-codex-card ${known ? '' : 'nr-codex-card--undiscovered'}" style="--card-accent:${escapeHtml(relic.accentColor)}">
              <div class="nr-card-top">
                <span class="nr-rarity">${escapeHtml(getRarityLabel(relic.rarity))}</span>
                <span style="font-size:10px;color:${known ? '#b8ff00' : '#7f8fa6'};font-weight:700;">
                  ${known ? '● 已收录' : '○ 未拾取'}
                </span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <div class="nr-card-icon" style="width:28px;height:28px;flex-shrink:0;">${renderRelicSvg(relic.iconKey)}</div>
                <div>
                  <div class="nr-codex-name">${escapeHtml(relic.name)}</div>
                  <div style="font-size:10px;font-weight:700;color:var(--card-accent)">${escapeHtml(relic.shortEffect)}</div>
                </div>
              </div>
              <div class="nr-codex-desc">${escapeHtml(relic.description)}</div>
            </div>
          `;
        })
        .join('');

      contentHtml = `
        <div class="nr-pause-section-kicker" style="color:#ffd859;margin-bottom:6px;">
          DUAL-RELIC SYNERGIES // 双芯片共鸣羁绊 (${discoveredSynergies.size} / ${totalSynergies})
        </div>
        <div class="nr-synergy-grid">${synergiesHtml}</div>
        <div class="nr-pause-section-kicker" style="margin-bottom:6px;">
          NEURAL RELIC CHIPS // 核心遗物芯片库 (${discoveredRelics.size} / ${totalRelics})
        </div>
        <div class="nr-relic-codex-grid">${relicsHtml}</div>
      `;
    }

    const tacticalBanner =
      activeTab === 'enemies'
        ? `<div class="nr-tactical-strip" style="margin:0 0 8px;">
             <strong style="color:#ffd859">立体 AI 与防空反制：</strong>
             地面敌机支持跨平台追击与越障飞跃；近战敌机在玩家悬停头顶时会触发红色对空预警反斩，连续空中下劈弹跳命中 2 次将激发敌机 1.2s 对空霸体反击。
           </div>`
        : `<div class="nr-tactical-strip" style="margin:0 0 8px;">
             <strong style="color:#ffd859">四阶清房宝箱与构筑机制：</strong>
             清房概率空投 <span style="color:#7d9b8a">Ⅰ 锈铁补给箱</span> / <span style="color:#00f0ff">Ⅱ 制式芯片箱</span> / <span style="color:#ffd859">Ⅲ 黄金加密箱（含免费武器 +1 Lv/+${Math.round(WEAPON_BALANCE.WEAPON_LEVEL_DAMAGE_STEP * 100)}% 伤）</span> / <span style="color:#ff2a85">Ⅳ 超频史诗核心箱</span>；无伤肃清提升 +18% 掉率并显著提升高阶品质权重。
           </div>`;

    host.activate(`
      <div class="nr-backdrop">
        <div class="nr-panel nr-panel--wide" data-codex-scroll>
          <div class="nr-header">
            <div>
              <div class="nr-kicker">HOLOGRAPHIC TACTICAL CODEX // 全息战术图鉴</div>
              <div class="nr-title">废土数据库与构筑档案</div>
              <div class="nr-subtitle">
                图鉴收录总进度：敌机与首领 ${discoveredEnemies.size}/${totalEnemies} · 遗物芯片 ${discoveredRelics.size}/${totalRelics} · 共鸣羁绊 ${discoveredSynergies.size}/${totalSynergies}
              </div>
            </div>
            <button type="button" class="nr-btn nr-btn--ghost" data-action="codex-close">
              关闭图鉴 <span class="nr-pc-hint">[ESC / B]</span>
            </button>
          </div>

          <div class="nr-tabs">
            <button
              type="button"
              class="nr-tab ${activeTab === 'enemies' ? 'nr-tab--active' : ''}"
              data-codex-tab="enemies"
            >
              【敌机与首领图鉴 (${totalEnemies})】
            </button>
            <button
              type="button"
              class="nr-tab ${activeTab === 'relics' ? 'nr-tab--active' : ''}"
              data-codex-tab="relics"
            >
              【遗物芯片与共鸣 (${totalRelics} / ${totalSynergies})】
            </button>
          </div>

          ${tacticalBanner}
          ${contentHtml}

          <div class="nr-key-guide">
            <span class="nr-key-guide-item"><span class="nr-key">A/D · ←/→ · TAB</span> 切换分页</span>
            <span class="nr-key-guide-item"><span class="nr-key">W/S · ↑/↓</span> 滚动浏览</span>
            <span class="nr-key-guide-item"><span class="nr-key">ESC / [B]</span> 关闭</span>
          </div>
        </div>
      </div>
    `);

    const scrollEl = host.container.querySelector<HTMLElement>('[data-codex-scroll]');

    host.container.querySelectorAll<HTMLButtonElement>('[data-codex-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.codexTab === 'relics' ? 'relics' : 'enemies';
        if (next === activeTab) return;
        activeTab = next;
        host.emitClick(1.06);
        renderCodex();
      });
    });

    host.container.querySelectorAll<HTMLButtonElement>('[data-codex-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.codexFilter as 'all' | BiomeId | 'boss';
        if (f === enemyFilter) return;
        enemyFilter = f;
        host.emitClick(1.04);
        renderCodex();
      });
    });

    host.container
      .querySelector<HTMLButtonElement>('[data-action="codex-close"]')
      ?.addEventListener('click', triggerClose);

    host.setKeyHandler((e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < 140) return;
        triggerClose();
      } else if (
        e.code === 'Tab' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyA' ||
        e.code === 'KeyD'
      ) {
        e.preventDefault();
        e.stopPropagation();
        activeTab = activeTab === 'enemies' ? 'relics' : 'enemies';
        host.emitClick(1.04);
        renderCodex();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        scrollEl?.scrollBy({ top: 120, behavior: 'smooth' });
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        scrollEl?.scrollBy({ top: -120, behavior: 'smooth' });
      }
    });

    host.setNavHandler((nav) => {
      if (nav.cancel || nav.pause) {
        if (performance.now() - openedAt < 140) return;
        triggerClose();
        return;
      }
      if (nav.left || nav.right) {
        activeTab = activeTab === 'enemies' ? 'relics' : 'enemies';
        host.emitClick(1.04);
        renderCodex();
      } else if (nav.down) {
        scrollEl?.scrollBy({ top: 120, behavior: 'smooth' });
      } else if (nav.up) {
        scrollEl?.scrollBy({ top: -120, behavior: 'smooth' });
      }
    });
  };

  renderCodex();
}

/**
 * A 股龙头复盘看板 · 前端渲染逻辑
 * ------------------------------------------------------------
 * 纯原生 JS（无构建步骤）。数据来源：
 *   1) GET /api/dashboard?date=latest   （本地 server.py 提供）
 *   2) 失败时回退静态文件 data/latest.json（或 data/daily/<date>.json）
 * 渲染只消费 docs/api-contract.md 契约字段；signals 为空时展示「信号计算中」空态。
 * 依赖：web/vendor/echarts.min.js（本地化，不外网）；缺失时趋势图自动降级为手写 SVG。
 */
'use strict';

(function () {
  /* ============================================================
   * 0. 契约字段清单（node 自测脚本据此核对 latest.json 字段完整性）
   *    语法：a.b 普通字段；a[] 数组元素展开
   * ============================================================ */
  const CONTRACT_FIELDS = [
    "date",
    "generated_at",
    "data_quality.kline_stocks",
    "data_quality.kline_ratio",
    "data_quality.pool_window",
    "data_quality.notes",
    "sentiment.stage.code",
    "sentiment.stage.label",
    "sentiment.stage.score",
    "sentiment.stage.reasons",
    "sentiment.breadth.zt_count",
    "sentiment.breadth.dt_count",
    "sentiment.breadth.blown_count",
    "sentiment.breadth.blown_rate",
    "sentiment.breadth.max_consecutive",
    "sentiment.breadth.consecutive_count",
    "sentiment.breadth.first_board_count",
    "sentiment.breadth.up_count",
    "sentiment.breadth.down_count",
    "sentiment.breadth.flat_count",
    "sentiment.breadth.total_amount",
    "sentiment.breadth.avg_pct",
    "sentiment.breadth.median_pct",
    "sentiment.breadth.indexes",
    "sentiment.breadth.indexes[].code",
    "sentiment.breadth.indexes[].name",
    "sentiment.breadth.indexes[].close",
    "sentiment.breadth.indexes[].pct_chg",
    "sentiment.prev_zt.date",
    "sentiment.prev_zt.count",
    "sentiment.prev_zt.avg_pct",
    "sentiment.prev_zt.red_rate",
    "sentiment.prev_zt.limit_rate",
    "sentiment.prev_zt.promote",
    "sentiment.trend",
    "sentiment.trend[].date",
    "sentiment.trend[].zt_count",
    "sentiment.trend[].dt_count",
    "sentiment.trend[].max_consecutive",
    "sentiment.trend[].total_amount",
    "sentiment.trend[].index_pct",
    "sentiment.trend[].prev_zt_avg_pct",
    "sentiment.trend[].blown_rate",
    "ladder.max_boards",
    "ladder.levels",
    "ladder.levels[].boards",
    "ladder.levels[].stocks",
    "ladder.levels[].stocks[].code",
    "ladder.levels[].stocks[].name",
    "ladder.levels[].stocks[].industry",
    "ladder.levels[].stocks[].consecutive",
    "ladder.levels[].stocks[].first_seal",
    "ladder.levels[].stocks[].last_seal",
    "ladder.levels[].stocks[].open_times",
    "ladder.levels[].stocks[].seal_amount",
    "ladder.levels[].stocks[].seal_ratio",
    "ladder.levels[].stocks[].turnover",
    "ladder.levels[].stocks[].float_mktcap",
    "ladder.levels[].stocks[].price",
    "ladder.levels[].stocks[].amount",
    "ladder.levels[].stocks[].zt_stat",
    "ladder.levels[].stocks[].tags",
    "ladder.levels[].stocks[].is_space",
    "ladder.broken",
    "ladder.broken[].code",
    "ladder.broken[].name",
    "ladder.broken[].boards",
    "ladder.broken[].reason",
    "sectors",
    "sectors[].name",
    "sectors[].zt_count",
    "sectors[].max_boards",
    "sectors[].ladder",
    "sectors[].ladder_complete",
    "sectors[].amount",
    "sectors[].pct_chg",
    "sectors[].leader",
    "sectors[].leader.name",
    "sectors[].leader.consecutive",
    "sectors[].stocks",
    "themes",
    "themes[].rank",
    "themes[].name",
    "themes[].zt_count",
    "themes[].zt_ratio",
    "themes[].max_boards",
    "themes[].ladder",
    "themes[].ladder_complete",
    "themes[].avg_pct",
    "themes[].member_count",
    "themes[].leader",
    "themes[].leader.name",
    "themes[].stocks",
    "themes[].stocks[].code",
    "themes[].stocks[].name",
    "themes[].stocks[].consecutive",
    "amount_tiers",
    "amount_tiers[].label",
    "amount_tiers[].count",
    "amount_tiers[].amount",
    "amount_rank",
    "amount_rank[].rank",
    "amount_rank[].code",
    "amount_rank[].name",
    "amount_rank[].amount",
    "amount_rank[].pct_chg",
    "amount_rank[].float_mktcap",
    "amount_rank[].lb",
    "amount_rank[].main_inflow",
    "amount_rank[].turnover",
    "signals",
    "signals.breakout",
    "signals.second_wave",
    "signals.dip",
    "signals.resonance",
    "signals.breakout[].code",
    "signals.breakout[].name",
    "signals.breakout[].score",
    "signals.breakout[].industry",
    "signals.breakout[].close",
    "signals.breakout[].pct_chg",
    "signals.breakout[].consecutive",
    "signals.breakout[].gates",
    "signals.breakout[].gates[].key",
    "signals.breakout[].gates[].label",
    "signals.breakout[].gates[].status",
    "signals.breakout[].gates[].text",
    "signals.breakout[].detail",
    "signals.second_wave[].code",
    "signals.second_wave[].name",
    "signals.second_wave[].score",
    "signals.second_wave[].industry",
    "signals.second_wave[].close",
    "signals.second_wave[].pct_chg",
    "signals.second_wave[].consecutive",
    "signals.second_wave[].gates",
    "signals.second_wave[].detail",
    "signals.dip[].code",
    "signals.dip[].name",
    "signals.dip[].score",
    "signals.dip[].industry",
    "signals.dip[].close",
    "signals.dip[].pct_chg",
    "signals.dip[].consecutive",
    "signals.dip[].gates",
    "signals.dip[].detail",
    "signals.resonance[].code",
    "signals.resonance[].name",
    "signals.resonance[].score",
    "signals.resonance[].levels",
    "signals.resonance[].text",
    "zt_detail",
    "zt_detail[].code",
    "zt_detail[].name",
    "zt_detail[].consecutive",
    "zt_detail[].industry",
    "zt_detail[].theme",
    "zt_detail[].theme_zt_count",
    "zt_detail[].theme_rel_pct",
    "zt_detail[].first_seal",
    "zt_detail[].last_seal",
    "zt_detail[].open_times",
    "zt_detail[].seal_amount",
    "zt_detail[].seal_ratio",
    "zt_detail[].turnover",
    "zt_detail[].float_mktcap",
    "zt_detail[].price",
    "zt_detail[].amount",
    "zt_detail[].pct_chg",
    "zt_detail[].zt_stat",
    "zt_detail[].sector_rank",
    "zt_detail[].next_day",
    "zt_detail[].next_day.open_pct",
    "zt_detail[].next_day.close_pct",
    "zt_detail[].reason",
    "zt_detail[].limit_up_type",
    "zt_detail[].ths_high_days",
    "zt_detail[].is_again_limit",
    "hot_rank",
    "hot_rank.generated_at",
    "hot_rank.day",
    "hot_rank.day[].rank",
    "hot_rank.day[].code",
    "hot_rank.day[].name",
    "hot_rank.day[].hot",
    "hot_rank.day[].pct",
    "hot_rank.day[].reason",
    "hot_rank.hour",
    "hot_rank.hour[].rank",
    "hot_rank.hour[].code",
    "hot_rank.hour[].name",
    "hot_rank.hour[].hot",
    "hot_rank.hour[].pct",
    "hot_rank.hour[].reason",
    "hot_rank.skyrocket",
    "hot_rank.skyrocket[].rank",
    "hot_rank.skyrocket[].code",
    "hot_rank.skyrocket[].name",
    "hot_rank.skyrocket[].pct",
    "hot_rank.skyrocket[].tags",
    "news",
    "news.generated_at",
    "news.items",
    "news.items[].time",
    "news.items[].level",
    "news.items[].brief",
    "news.items[].subjects",
    "news.items[].stocks",
    "sectors[].source",
    "themes[].source",
    "themes[].board_code",
    "themes[].limit_up_num",
    "themes[].continuous_plate_num",
    "themes[].high",
    "themes[].days",
    "zt_detail[].ths_industry",
    "zt_detail[].ths_concepts",
    "zt_detail[].ths_block",
    "data_checks",
    "data_checks.date",
    "data_checks.zt_pool",
    "data_checks.zt_pool.em",
    "data_checks.zt_pool.ths",
    "data_checks.zt_pool.diff",
    "data_checks.zt_pool.note",
    "data_checks.blown",
    "data_checks.blown.source",
    "data_checks.blown.count",
    "data_checks.blown.rebuild",
    "data_checks.ladder",
    "data_checks.ladder[].height",
    "data_checks.ladder[].ours",
    "data_checks.ladder[].ths",
    "data_checks.ladder[].ok",
    "themes[].strength",
    "themes[].delta",
    "themes[].family",
    "theme_pulse",
    "theme_pulse.strongest",
    "theme_pulse.strongest.name",
    "theme_pulse.strongest.family",
    "theme_pulse.strongest.strength",
    "theme_pulse.strongest.delta",
    "theme_pulse.strongest.zt_count",
    "theme_pulse.strongest.continuous_plate_num",
    "theme_pulse.strongest.high",
    "theme_pulse.strongest.days",
    "theme_pulse.strongest.leader",
    "theme_pulse.warming",
    "theme_pulse.warming[].name",
    "theme_pulse.warming[].family",
    "theme_pulse.warming[].strength",
    "theme_pulse.warming[].delta",
    "theme_pulse.warming[].zt_count",
    "theme_pulse.warming[].high",
    "theme_pulse.warming[].days",
    "families",
    "families[].name",
    "families[].strength",
    "families[].delta",
    "families[].leader_theme",
    "families[].warming_branch",
    "families[].themes",
    "families[].themes[].name",
    "families[].themes[].strength",
    "families[].themes[].delta",
    "families[].themes[].zt_count",
    "rotation",
    "rotation[].name",
    "rotation[].family",
    "rotation[].strength",
    "rotation[].delta",
    "rotation[].zt_count",
    "rotation[].high",
    "rotation[].days",
    "rotation[].reason",
    "events",
    "events[].type",
    "events[].count",
    "events[].stocks",
    "events[].stocks[].code",
    "events[].stocks[].name",
    "events[].stocks[].reason",
    "events[].news",
    "events[].news[].time",
    "events[].news[].level",
    "events[].news[].brief",
    "zt_detail[].events",
    "overnight",
    "overnight.generated_at",
    "overnight.quotes",
    "overnight.quotes[].key",
    "overnight.quotes[].name",
    "overnight.quotes[].market",
    "overnight.quotes[].price",
    "overnight.quotes[].pct",
    "overnight.quotes[].time",
    "overnight.mapping",
    "overnight.mapping[].theme",
    "overnight.mapping[].trigger",
    "overnight.mapping[].direction",
    "overnight.mapping[].strength",
    "overnight.mapping[].note",
    "overnight.summary",
    "risk",
    "risk.generated_at",
    "risk.date",
    "risk.summary",
    "risk.summary.high",
    "risk.summary.mid",
    "risk.summary.items",
    "risk.summary.unlock_count",
    "risk.summary.unlock_watch_count",
    "risk.summary.universe",
    "risk.items",
    "risk.items[].code",
    "risk.items[].name",
    "risk.items[].risk_level",
    "risk.items[].risk_tags",
    "risk.items[].title",
    "risk.items[].notice_date",
    "risk.unlocks",
    "risk.unlocks[].code",
    "risk.unlocks[].name",
    "risk.unlocks[].free_date",
    "risk.unlocks[].shares_wan",
    "risk.unlocks[].market_cap_wan",
    "risk.unlocks[].ratio",
    "risk.unlocks[].shares_type",
    "risk.unlocks[].in_watch",
    "risk.unlock_watch",
    "risk.unlock_watch[].code",
    "risk.unlock_watch[].name",
    "risk.unlock_watch[].free_date",
    "risk.unlock_watch[].in_watch",
    "risk.calendar",
    "risk.calendar[].date",
    "risk.calendar[].kind",
    "risk.calendar[].title",
    "risk.calendar[].detail",
    "risk.calendar[].importance",
    "risk.summary.low",
    "risk.summary.stocks",
    "risk.items[].risk_score",
    "risk.items[].level_code",
    "risk.items[].count",
    "risk.items[].latest_title",
    "risk.items[].latest_date",
    "risk.items[].titles",
    "risk.items[].dates",
    "review_flow",
    "review_flow.date",
    "review_flow.step1_index",
    "review_flow.step1_index.items",
    "review_flow.step1_index.items[].name",
    "review_flow.step1_index.items[].pct",
    "review_flow.step1_index.style",
    "review_flow.step1_index.style.label",
    "review_flow.step1_index.style.detail",
    "review_flow.step2_amount",
    "review_flow.step2_amount.total_yi",
    "review_flow.step2_amount.ratio_prev",
    "review_flow.step2_amount.ratio5",
    "review_flow.step2_amount.ratio20",
    "review_flow.step2_amount.zone",
    "review_flow.step2_amount.zone.code",
    "review_flow.step2_amount.zone.range",
    "review_flow.step2_amount.zone.desc",
    "review_flow.step2_amount.trend",
    "review_flow.step2_amount.crossing",
    "review_flow.step3_zt",
    "review_flow.step3_zt.zt",
    "review_flow.step3_zt.dt",
    "review_flow.step3_zt.blown_rate",
    "review_flow.step3_zt.delta_zt",
    "review_flow.step3_zt.label",
    "review_flow.step4_breadth",
    "review_flow.step4_breadth.current",
    "review_flow.step4_breadth.prev",
    "review_flow.step4_breadth.label",
    "review_flow.step5_boards",
    "review_flow.step5_boards.top_gain",
    "review_flow.step5_boards.top_loss",
    "review_flow.step5_boards.inflow",
    "review_flow.step5_boards.outflow",
    "review_flow.step5_boards.continuity",
    "review_flow.step6_candidates",
    "review_flow.step6_candidates.zt_list",
    "review_flow.step6_candidates.big_amount",
    "review_flow.step6_candidates.common_industries",
    "review_flow.step6_candidates.potential_leaders",
    "review_flow.step6_candidates.counts",
    "review_flow.step7_ladder",
    "review_flow.step7_ladder.max_board",
    "review_flow.step7_ladder.levels",
    "review_flow.step7_ladder.broken",
    "review_flow.step7_ladder.broken_count",
    "review_flow.step8_watch",
    "review_flow.step8_watch.indices",
    "review_flow.step8_watch.groups",
    "review_flow.step8_watch.etf",
    "review_flow.step8_watch.capacity_core",
    "zt_detail[].risk",
    "lhb",
    "lhb.date",
    "lhb.generated_at",
    "lhb.summary",
    "lhb.summary.count",
    "lhb.summary.net_buy_total",
    "lhb.summary.inst_net",
    "lhb.summary.youzi_net",
    "lhb.items",
    "lhb.items[].code",
    "lhb.items[].name",
    "lhb.items[].reason",
    "lhb.items[].net_amt",
    "lhb.items[].buy_amt",
    "lhb.items[].sell_amt",
    "lhb.items[].turnover",
    "lhb.items[].deal_ratio",
    "lhb.items[].change_rate",
    "lhb.items[].inst_net",
    "lhb.items[].youzi_net",
    "lhb.items[].north_net",
    "lhb.items[].tags",
    "lhb.items[].seats",
    "lhb.items[].d1",
    "lhb.items[].d2",
    "lhb.items[].d5",
    "calendar",
    "calendar[].date",
    "calendar[].kind",
    "calendar[].code",
    "calendar[].name",
    "calendar[].title",
    "calendar[].detail",
    "calendar[].importance",
    "zt_detail[].lhb",
    "lhb_stats",
    "lhb_stats.generated_at",
    "lhb_stats.window_days",
    "lhb_stats.date_range",
    "lhb_stats.min_samples",
    "lhb_stats.sample",
    "lhb_stats.sample.lhb_days",
    "lhb_stats.sample.seat_rows",
    "lhb_stats.sample.seats",
    "lhb_stats.sample.qualified_seats",
    "lhb_stats.by_kind",
    "lhb_stats.by_kind[].kind",
    "lhb_stats.by_kind[].kind_label",
    "lhb_stats.by_kind[].count",
    "lhb_stats.by_kind[].d1_n",
    "lhb_stats.by_kind[].d1_win_rate",
    "lhb_stats.by_kind[].avg_d1",
    "lhb_stats.top_seats",
    "lhb_stats.top_seats[].dept",
    "lhb_stats.top_seats[].kind",
    "lhb_stats.top_seats[].kind_label",
    "lhb_stats.top_seats[].label",
    "lhb_stats.top_seats[].count",
    "lhb_stats.top_seats[].d1_n",
    "lhb_stats.top_seats[].d1_win_rate",
    "lhb_stats.top_seats[].avg_d1",
    "lhb_stats.top_seats[].avg_d2",
    "lhb_stats.top_seats[].avg_d5",
    "lhb_stats.top_seats[].net_total",
    "lhb_stats.top_seats[].last_date",
    "lhb_stats.top_by_count",
    "lhb_stats.youzi",
    "core_pool",
    "core_pool.date",
    "core_pool.generated_at",
    "core_pool.summary",
    "core_pool.summary.zt",
    "core_pool.summary.strong",
    "core_pool.summary.mainline_themes",
    "core_pool.summary.market_core",
    "core_pool.summary.龙头",
    "core_pool.summary.核心",
    "core_pool.summary.边缘",
    "core_pool.summary.杂毛",
    "core_pool.market_core",
    "core_pool.market_core[].code",
    "core_pool.market_core[].name",
    "core_pool.market_core[].status",
    "core_pool.market_core[].pct_chg",
    "core_pool.market_core[].consecutive",
    "core_pool.market_core[].amount",
    "core_pool.market_core[].score",
    "core_pool.market_core[].tier",
    "core_pool.market_core[].theme",
    "core_pool.market_core[].tags",
    "core_pool.themes",
    "core_pool.themes[].name",
    "core_pool.themes[].limit_up_num",
    "core_pool.themes[].high",
    "core_pool.themes[].days",
    "core_pool.themes[].rank",
    "core_pool.themes[].core",
    "core_pool.themes[].core[].code",
    "core_pool.themes[].core[].name",
    "core_pool.themes[].core[].score",
    "core_pool.themes[].core[].tier",
    "core_pool.themes[].core[].status",
    "core_pool.themes[].edge_count",
    "core_pool.themes[].junk_count",
    "core_pool.themes[].total",
    "core_pool.non_mainline",
    "core_pool.non_mainline.themes",
    "core_pool.non_mainline.stocks",
    "core_pool.broken_pool",
    "core_pool.broken_pool[].code",
    "core_pool.broken_pool[].name",
    "core_pool.broken_pool[].prev_date",
    "core_pool.broken_pool[].prev_consecutive",
    "core_pool.broken_pool[].today_pct",
    "core_pool.broken_pool[].amount_ratio",
    "core_pool.broken_pool[].hold_support",
    "core_pool.broken_pool[].tag",
    "core_pool.market_core[].role",
    "core_pool.market_core[].first_seal",
    "core_pool.market_core[].early_seal",
    "core_pool.market_core[].open_times",
    "core_pool.market_core[].seal_quality",
    "core_pool.market_core[].score_base",
    "core_pool.market_core[].kawei_bonus",
    "core_pool.market_core[].role_bonus",
    "zt_detail[].core",
    "signals.breakout[].core_tier",
    "signals.breakout[].core_score",
    "signals.second_wave[].core_tier",
    "signals.second_wave[].core_score",
    "signals.dip[].core_tier",
    "signals.dip[].core_score",
    "signals.resonance[].core_tier",
    "signals.resonance[].core_score"
  ];

  /* ============================================================
   * 1. 常量
   * ============================================================ */
  const STAGES = [
    { code: 'freeze', label: '冰点', color: '#3b82f6' },
    { code: 'start', label: '启动', color: '#22d3ee' },
    { code: 'ferment', label: '发酵', color: '#10b981' },
    { code: 'climax', label: '高潮', color: '#f59e0b' },
    { code: 'diverge', label: '分歧', color: '#ef4444' },
    { code: 'ebb', label: '退潮', color: '#8b5cf6' }
  ];
  const STAGE_DESC = {
    freeze: '冰点：涨停稀少、跌停密集，亏钱效应极致，等待修复信号',
    start: '启动：首板增多、炸板率回落，新周期萌芽',
    ferment: '发酵：连板梯队成型、晋级率抬升，主线逐步清晰',
    climax: '高潮：涨停家数与最高板同步走强，注意分歧转一致后的兑现',
    diverge: '分歧：高位炸板、晋级率下滑，去弱留强',
    ebb: '退潮：跌停增多、连板高度压缩，控制仓位'
  };
  const STAGE_LABELS = STAGES.reduce(function (map, stage) {
    map[stage.code] = stage.label;
    return map;
  }, {});
  const SIGNAL_TABS = [
    {
      key: 'breakout',
      label: '首次突破',
      kind: '突破',
      emptyDesc: '放量突破前高 / 平台 + MA60 / 年线 + 板块共振 + 量价确认，正在扫描全市场。',
      doneDesc: '今日无个股同时满足「放量突破前高 / 平台 + 均线多头 + 板块共振」，普跌环境下空仓等待更确定的机会。'
    },
    {
      key: 'second_wave',
      label: '二波',
      kind: '二波',
      emptyDesc: '首波涨幅 → 回踩不破关键位 → 缩量企稳 → 反包 / 创新高，正在匹配模板形态。',
      doneDesc: '今日无个股满足「首波回踩不破关键位 + 缩量企稳 + 反包 / 创新高」的二波条件。'
    },
    {
      key: 'dip',
      label: '趋势低吸',
      kind: '低吸',
      emptyDesc: 'MA20 > MA60 多头排列 + 回踩缩量 + 主线板块内，正在筛选。',
      doneDesc: '今日无个股满足「MA20 > MA60 多头 + 回踩缩量 + 主线板块」的低吸条件。'
    },
    {
      key: 'resonance',
      label: '四层共振',
      kind: '共振',
      emptyDesc: '个股形态 → 量价 → 板块 → 大盘，四层逐级共振评分，正在计算。',
      doneDesc: '今日无个股在个股形态 / 量价 / 板块 / 大盘四层上形成有效共振。'
    }
  ];
  const RES_LABELS = { stock: '个股形态', volume: '量价', sector: '板块', market: '大盘' };
  const STATUSES = ['green', 'yellow', 'red', 'gray'];
  const DETAIL_RULES = [
    // 契约通用（突破 / 二波 / 低吸均可能出现）
    { keys: ['distance_to_high', 'distance_to_platform'], label: '距前高', fmt: fmtRatioPct },
    { keys: ['volume_ratio', 'vol_ratio'], label: '量比', fmt: fmtX },
    { keys: ['above_ma60'], label: 'MA60', fmt: fmtAbove },
    // 二波
    { keys: ['wave_gain', 'first_wave_gain'], label: '首波涨幅', fmt: fmtRatioPct },
    { keys: ['retrace', 'retrace_pct', 'pullback_pct'], label: '回撤', fmt: fmtRatioPct },
    { keys: ['pb_vol_ratio'], label: '回踩量比', fmt: fmtX },
    { keys: ['rebound'], label: '反包', fmt: fmtRatioPct },
    { keys: ['distance_to_peak'], label: '距首波高', fmt: fmtRatioPct },
    { keys: ['new_high'], label: '创新高', fmt: fmtBool },
    { keys: ['above_short_ma'], label: '短线均线', fmt: fmtAbove },
    { keys: ['volume_expand'], label: '放量', fmt: fmtX },
    { keys: ['pullback_days'], label: '回踩', fmt: fmtDays },
    { keys: ['key_support'], label: '关键支撑', fmt: fmtPrice },
    // 趋势低吸
    { keys: ['dist_ma20'], label: '距MA20', fmt: fmtRatioPct },
    { keys: ['drawdown_20d'], label: '20日回撤', fmt: fmtRatioPct },
    { keys: ['dip_mode'], label: '低吸类型', fmt: function (v) { return v == null ? '—' : String(v); } },
    { keys: ['dd_from_peak'], label: '距峰值回撤', fmt: fmtRatioPct },
    { keys: ['rebound_20d'], label: '自低点反弹', fmt: fmtSignedPctNum },
    { keys: ['quiet_ratio'], label: '量窒息比', fmt: fmtX },
    { keys: ['vol_ratio_today'], label: '当日量比', fmt: fmtX },
    { keys: ['pct_3d'], label: '3日涨幅', fmt: fmtSignedPctNum },
    { keys: ['is_big_cap'], label: '趋势大票', fmt: fmtBool },
    { keys: ['vol_shrink', 'shrink_ratio'], label: '缩量', fmt: fmtX },
    { keys: ['pct_20d'], label: '20日涨幅', fmt: fmtSignedPctNum },
    { keys: ['close_pos'], label: '收盘位置', fmt: fmtRatioPct },
    { keys: ['multi_head'], label: '多头排列', fmt: fmtBool },
    { keys: ['sector_rank'], label: '板块内排名', fmt: fmtRank },
    { keys: ['support_gap'], label: '距支撑', fmt: fmtRatioPct },
    { keys: ['above_ma20'], label: 'MA20', fmt: fmtAbove }
  ];

  const state = {
    data: null,
    source: '',
    currentDate: 'latest',
    sortKey: 'consecutive',
    sortDir: 'desc',
    sector: '',
    boards: '',
    search: '',
    signalTab: 'breakout',
    signalTabTouched: false,
    sectorTab: 'industry',
    themeFilter: null,
    spaceCodes: new Set(),
    chart: null,
    chartObserver: null,
    renderErrors: [],
    auction: null,
    backtest: null,
    extrasLoaded: false,
    auctionOpen: false,
    refreshApiOk: false,
    refreshRunning: false,
    refreshTimer: null,
    refreshErrorCount: 0,
    refreshStatus: null,
    refreshLogOpen: false,
    ztCodes: new Set(),
    hotTab: 'day',
    newsAbOnly: false,
    newsCollapsed: false,
    checksOpen: false,
    activePage: 'overview',
    moreFields: false,
    ratingKind: 'theme',
    eventType: 'all',
    trendRendered: false,
    ratingFilter: null,
    riskTag: 'all',
    riskLevel: 'all',
    riskExpanded: {},
    riskOnly: false,
    lhbTag: 'all',
    lhbExpanded: false,
    lhbView: 'today',
    lhbStatsFilter: 'all',
    lhbStatsExpanded: false,
    signalsCoreOnly: true,
    detailCoreOnly: false,
    coreThemesView: 'family',
    calendarKind: 'all',
    _riskChipMaps: null,
    coreGroupExpanded: {},
    staticMode: false,
    staticReason: '',
    reviewBreadthChart: null,
    reviewTrendTab: 'sentiment',
    reviewTrendRange: 60,
    reviewTrendsChart: null,
    themeTempRange: 30,
    themeTempChart: null,
    ovTrendRange: 60,
    ovSentimentTrendChart: null,
    ovVolumeTrendChart: null,
    searchQuery: '',
    searchItems: [],
    searchActive: -1
  };

  /* ============================================================
   * 2. DOM / 格式化工具
   * ============================================================ */
  function $(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    if (value == null) return '';
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function toNum(value) {
    if (value == null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function clamp(n, min, max) {
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function fmtInt(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return Math.round(n).toLocaleString('zh-CN');
  }

  function fmtNum(value, digits) {
    const n = toNum(value);
    if (n == null) return '—';
    const d = digits == null ? 2 : digits;
    return n.toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function fmtPct(value, digits) {
    const n = toNum(value);
    if (n == null) return '—';
    const d = digits == null ? 2 : digits;
    return (n > 0 ? '+' : '') + n.toFixed(d) + '%';
  }

  function fmtPctRaw(value, digits) {
    const n = toNum(value);
    if (n == null) return '—';
    const d = digits == null ? 1 : digits;
    return n.toFixed(d) + '%';
  }

  function fmtRate(value, digits) {
    const n = toNum(value);
    if (n == null) return '—';
    const d = digits == null ? 1 : digits;
    return (n * 100).toFixed(d) + '%';
  }

  function fmtRatioPct(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return (n * 100).toFixed(1) + '%';
  }

  /** 去掉小数末尾多余的 0：30.0% → 30%，-3.40% → -3.4% */
  function trimZeros(text) {
    if (text.indexOf('.') < 0) return text;
    return text.replace(/0+$/, '').replace(/\.$/, '');
  }

  /** 允许带 + 号、自动精简小数的百分比（KPI 主数值用） */
  function fmtPctSmart(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return (n > 0 ? '+' : '') + trimZeros(n.toFixed(2)) + '%';
  }

  /** 比例 → 百分比，自动精简小数（0.3 → 30%，0.3043 → 30.4%） */
  function fmtRateSmart(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return trimZeros((n * 100).toFixed(1)) + '%';
  }

  /** 已经是百分数单位的数值：+7.48% */
  function fmtSignedPctNum(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }

  function fmtAbove(value) {
    if (value == null) return '—';
    return value ? '上方' : '下方';
  }

  function fmtPrice(value) {
    const n = toNum(value);
    return n == null ? '—' : n.toFixed(2);
  }

  function fmtDays(value) {
    const n = toNum(value);
    return n == null ? '—' : Math.round(n) + ' 天';
  }

  function fmtBool(value) {
    if (value == null) return '—';
    return value ? '是' : '否';
  }

  function unlockRatioInfo(value) {
    const n = toNum(value);
    if (n == null) return null;
    const abnormal = n > 1;
    return { raw: n, abnormal: abnormal, text: (abnormal ? n.toFixed(1) : (n * 100).toFixed(2)) + '%' };
  }

  function fmtX(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return n.toFixed(2) + 'x';
  }

  function fmtRank(value) {
    const n = toNum(value);
    return n == null ? '—' : '第 ' + Math.round(n);
  }

  /** 成交额 / 市值：元 → 万亿 / 亿 / 万 */
  function fmtAmount(value) {
    const n = toNum(value);
    if (n == null) return '—';
    const abs = Math.abs(n);
    if (abs >= 1e12) return (n / 1e12).toFixed(2) + '万亿';
    if (abs >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (abs >= 1e4) return (n / 1e4).toFixed(0) + '万';
    return Math.round(n).toLocaleString('zh-CN');
  }

  /** 封单额 / 净流入：元 → 亿 / 万 */
  function fmtMoney(value) {
    const n = toNum(value);
    if (n == null) return '—';
    const abs = Math.abs(n);
    if (abs >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (abs >= 1e4) return (n / 1e4).toFixed(0) + '万';
    return Math.round(n).toLocaleString('zh-CN');
  }

  function fmtSignedMoney(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return (n > 0 ? '+' : '') + fmtMoney(n);
  }

  function pctClass(value) {
    const n = toNum(value);
    if (n == null) return '';
    return n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
  }

  function fmtDateTime(value) {
    if (!value) return '—';
    return String(value).replace('T', ' ').replace('Z', '');
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      const args = arguments;
      const self = this;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(self, args);
      }, wait);
    };
  }

  /* ============================================================
   * 3. 涨停明细列定义（依赖上面的格式化函数）
   * ============================================================ */
  const DETAIL_BASE_COLUMNS = [
    { key: 'code', label: '代码', type: 'text', cls: 'mono', render: function (r) { return esc(r.code); } },
    {
      key: 'name', label: '名称', type: 'text', cls: 'name-col',
      render: function (r) {
        const space = state.spaceCodes.has(r.code) ? '<span class="tag-space-inline">空间</span>' : '';
        const typeTag = r.limit_up_type === '一字板'
          ? '<span class="tag tag-inline tag-yizi">一字</span>'
          : (r.limit_up_type === 'T字板' ? '<span class="tag tag-inline tag-tzi">T字</span>' : '');
        const againTag = Number(r.is_again_limit) === 1 ? '<span class="tag tag-inline tag-again">反包</span>' : '';
        const titleBits = [];
        if (r.limit_up_type) titleBits.push('涨停类型 ' + r.limit_up_type);
        if (r.ths_high_days) titleBits.push('同花顺 ' + r.ths_high_days);
        if (r.reason) titleBits.push('原因 ' + r.reason);
        const title = titleBits.length ? ' title="' + esc(titleBits.join(' · ')) + '"' : '';
        const risk = (r.risk && typeof r.risk === 'object') ? r.risk : null;
        let riskMark = '';
        if (risk && (risk.level === 'high' || risk.level === 'mid')) {
          const riskTags = Array.isArray(risk.tags) ? risk.tags.filter(Boolean) : [];
          const riskTitleBits = [];
          riskTitleBits.push(riskTags.length ? riskTags.join('·') : '风险提示');
          if (risk.title) riskTitleBits.push(String(risk.title));
          if (risk.date) riskTitleBits.push(String(risk.date));
          riskMark = '<span class="risk-mark ' + risk.level + '" title="' +
            esc(riskTitleBits.join('｜')) + '" aria-label="' + (risk.level === 'high' ? '高风险' : '中风险') + '">⚠</span>';
        }
        const lhb = (r.lhb && typeof r.lhb === 'object') ? r.lhb : null;
        let lhbMark = '';
        if (lhb) {
          const lhbTags = Array.isArray(lhb.tags) ? lhb.tags.filter(Boolean) : [];
          const lhbTitleBits = ['龙虎榜', '净买 ' + fmtYi(lhb.net_amt)];
          if (toNum(lhb.inst_net) != null) lhbTitleBits.push('机构净买 ' + fmtYi(lhb.inst_net));
          if (toNum(lhb.youzi_net) != null) lhbTitleBits.push('游资净买 ' + fmtYi(lhb.youzi_net));
          if (lhbTags.length) lhbTitleBits.push(lhbTags.join('·'));
          lhbMark = '<span class="lhb-mark" title="' + esc(lhbTitleBits.join('｜')) + '" aria-label="龙虎榜">榜</span>';
        }
        return '<span' + title + '>' + esc(r.name) + '</span>' + riskMark + lhbMark + space + typeTag + againTag;
      }
    },
    {
      key: 'consecutive', label: '连板', type: 'num', cls: 'num',
      render: function (r) {
        const n = toNum(r.consecutive);
        if (n == null) return '—';
        return '<span class="consec-badge ' + (n >= 4 ? 'c4' : n === 3 ? 'c3' : n === 2 ? 'c2' : '') + '">' + n + '</span>';
      }
    },
    {
      key: 'industry', label: '行业', type: 'text',
      render: function (r) {
        const main = r.ths_industry || r.industry || '—';
        const bits = [];
        if (r.ths_industry) bits.push('同花顺行业 ' + r.ths_industry);
        if (r.industry) bits.push('东财行业 ' + r.industry);
        const title = bits.length ? ' title="' + esc(bits.join(' · ')) + '"' : '';
        return '<span class="industry-cell"' + title + '>' + esc(main) + '</span>';
      }
    },
    {
      key: 'theme', label: '题材', type: 'text',
      render: function (r) {
        const concepts = Array.isArray(r.ths_concepts) ? r.ths_concepts : [];
        const block = (r.ths_block && typeof r.ths_block === 'object') ? r.ths_block : null;
        const display = r.theme || (concepts.length ? concepts[0] : '');
        if (!display && !block) return '<span class="theme-none">—</span>';
        const count = toNum(r.theme_zt_count);
        const rel = toNum(r.theme_rel_pct);
        const titleBits = [];
        if (r.theme) {
          titleBits.push('最强题材「' + r.theme + '」' + (count == null ? '' : ' · 当日涨停 ' + count + ' 家') +
            (rel == null ? '' : ' · 相对全市场中位 ' + fmtPct(rel, 1)));
        }
        if (concepts.length) titleBits.push('同花顺概念：' + concepts.slice(0, 2).join(' / '));
        if (block) {
          const blockBits = ['龙头板块「' + (block.name || '—') + '」'];
          if (block.limit_up_num != null) blockBits.push('涨停 ' + fmtInt(block.limit_up_num) + ' 家');
          if (block.high) blockBits.push(String(block.high));
          if (block.days != null) blockBits.push('活跃 ' + fmtInt(block.days) + ' 天');
          titleBits.push(blockBits.join(' · '));
        }
        const mark = (concepts.length || block) ? '<small class="ths-mark">THS</small>' : '';
        return '<span class="theme-cell" title="' + esc(titleBits.join('；')) + '">' + esc(display) +
          (count == null ? '' : '<small class="theme-count">' + fmtInt(count) + '家</small>') + mark + '</span>';
      }
    },
    { key: 'first_seal', label: '首封', type: 'text', cls: 'mono', render: function (r) { const profile = corePoolProfiles()[r.code] || {}; return esc(r.first_seal || (r.core && r.core.first_seal) || profile.first_seal || '—'); } },
    { key: 'last_seal', label: '最后封', type: 'text', cls: 'mono', render: function (r) { return esc(r.last_seal || '—'); } },
    { key: 'open_times', label: '炸板次数', type: 'num', cls: 'num', render: function (r) { return fmtInt(r.open_times); } },
    { key: 'seal_amount', label: '封单额', type: 'num', cls: 'num seal-amt', render: function (r) { return fmtMoney(r.seal_amount); } },
    { key: 'seal_ratio', label: '封成比', type: 'num', cls: 'num', render: function (r) { return fmtRate(r.seal_ratio); } },
    { key: 'turnover', label: '换手', type: 'num', cls: 'num', render: function (r) { return fmtPctRaw(r.turnover); } },
    { key: 'float_mktcap', label: '流通市值', type: 'num', cls: 'num', render: function (r) { return fmtAmount(r.float_mktcap); } },
    { key: 'price', label: '股价', type: 'num', cls: 'num', render: function (r) { return fmtNum(r.price, 2); } },
    { key: 'amount', label: '成交额', type: 'num', cls: 'num', render: function (r) { return fmtAmount(r.amount); } },
    {
      key: 'pct_chg', label: '涨幅', type: 'num', cls: 'num',
      render: function (r) { return '<span class="' + pctClass(r.pct_chg) + '">' + fmtPct(r.pct_chg) + '</span>'; }
    },
    { key: 'sector_rank', label: '板块内排名', type: 'num', cls: 'num', render: function (r) { return r.sector_rank == null ? '—' : '第 ' + fmtInt(r.sector_rank); } },
    { key: 'zt_stat', label: '涨停统计', type: 'text', render: function (r) { return esc(r.zt_stat || '—'); } },
    {
      key: 'next_day', label: '次日竞价', type: 'num', cls: 'next-cell',
      render: function (r) {
        const nd = r.next_day || {};
        if (nd.open_pct == null && nd.close_pct == null) return '待补';
        const parts = [];
        if (nd.open_pct != null) parts.push('开 ' + fmtPct(nd.open_pct));
        if (nd.close_pct != null) parts.push('收 ' + fmtPct(nd.close_pct));
        return parts.join(' · ');
      }
    }
  ];

  const DETAIL_REASON_COLUMN = {
    key: 'reason', label: '涨停原因', type: 'text', cls: 'reason-col',
    render: function (r) {
      if (!r.reason) return '<span class="reason-none">—</span>';
      const text = String(r.reason);
      const short = text.length > 14 ? text.slice(0, 14) + '…' : text;
      const bits = [text];
      if (r.limit_up_type) bits.push('涨停类型 ' + r.limit_up_type);
      if (r.ths_high_days) bits.push('同花顺 ' + r.ths_high_days);
      if (Number(r.is_again_limit) === 1) bits.push('反包再涨停');
      return '<span class="reason-cell" title="' + esc(bits.join(' · ')) + '">' + esc(short) + '</span>';
    }
  };

  /** 明细列：仅在当日数据带同花顺涨停原因/类型字段时插入「涨停原因」列（旧 JSON 自动隐藏） */
  const DETAIL_RISK_COLUMN = {
    key: 'risk', label: '风险', type: 'text', cls: 'risk-col',
    render: function (r) {
      const risk = (r.risk && typeof r.risk === 'object') ? r.risk : null;
      if (!risk) return '<span class="reason-none">—</span>';
      const tags = Array.isArray(risk.tags) ? risk.tags.filter(Boolean) : [];
      const level = risk.level === 'high' ? 'high' : 'mid';
      const text = tags.length ? tags.join('·') : (risk.title ? String(risk.title).slice(0, 14) : '风险提示');
      const title = [tags.join('·'), risk.title, risk.date].filter(Boolean).join('｜');
      return '<span class="risk-tags-cell ' + level + '" title="' + esc(title) + '">' + esc(text) + '</span>';
    }
  };

  const DETAIL_LHB_COLUMN = {
    key: 'lhb', label: '龙虎榜', type: 'text', cls: 'lhb-col',
    render: function (r) {
      const lhb = (r.lhb && typeof r.lhb === 'object') ? r.lhb : null;
      if (!lhb) return '<span class="reason-none">—</span>';
      const tags = Array.isArray(lhb.tags) ? lhb.tags.filter(Boolean) : [];
      const netText = fmtYi(lhb.net_amt);
      return '<span class="lhb-cell ' + lhbNetClass(lhb.net_amt) + '" title="' + esc(['净买 ' + netText].concat(tags).join('｜')) + '">' +
        netText + (tags.length ? '<small class="lhb-cell-tags">' + esc(tags.join('·')) + '</small>' : '') + '</span>';
    }
  };

  const DETAIL_CORE_COLUMN = {
    key: 'core', label: '辨识度 / 韧性', type: 'text', cls: 'core-col',
    render: function (r) {
      const core = (r.core && typeof r.core === 'object') ? r.core : null;
      if (!core) {
        const fallback = corePoolProfiles()[r.code];
        if (!fallback) return '<span class="reason-none">—</span>';
        return '<span class="core-cell" title="' + esc([fallback.tier, '辨识度 ' + coreScoreText(fallback), coreResilienceTitle(fallback)].filter(Boolean).join(' · ')) + '">' +
          '<span class="core-tier-tag ' + coreTierClass(fallback.tier || '未入池') + '">' + esc(fallback.tier || '未入池') + '</span>' +
          '<span class="core-score">' + (fallback.score == null ? '—' : fallback.score.toFixed(1)) + '</span></span>';
      }
      const profile = corePoolProfiles()[r.code] || core;
      const info = coreResilienceInfo(profile.tags ? profile : Object.assign({}, profile, { tags: core.tags }));
      const mergedTags = (Array.isArray(profile.tags) && profile.tags.length) ? profile.tags : (Array.isArray(core.tags) ? core.tags : []);
      const special = coreSpecialTags(mergedTags);
      const tier = core.tier || '未入池';
      const score = toNum(core.score);
      const titleBits = [tier, '辨识度 ' + coreScoreText(core), core.status || '', coreResilienceTitle(profile)].concat(mergedTags).filter(Boolean).join(' · ');
      return '<span class="core-cell" title="' + esc(titleBits) + '">' +
        '<span class="core-tier-tag ' + coreTierClass(tier) + '">' + esc(tier) + '</span>' +
        '<span class="core-score">' + (score == null ? '—' : score.toFixed(1)) + '</span>' +
        (info.resilience != null ? '<span class="core-res" title="' + esc(coreResilienceTitle(profile)) + '">韧 ' + info.resilience.toFixed(1) + '</span>' : '') +
        (info.weakResist ? '<span class="core-res-tag weak" title="弱市抗跌 · ' + esc(coreResilienceTitle(profile)) + '">抗跌</span>' : '') +
        (info.reversalLeadTag ? '<span class="core-res-tag lead" title="冰点领涨 · ' + esc(coreResilienceTitle(profile)) + '">领涨</span>' : '') +
        '</span>';
    }
  };

  const DETAIL_ROLE_COLUMN = {
    key: 'role', label: '地位', type: 'text', cls: 'role-col',
    render: function (r) {
      const profile = corePoolProfiles()[r.code] || {};
      const tier = (r.core && r.core.tier) || profile.tier || '';
      const role = coreRoleDisplay(tier, (r.core && r.core.role) || profile.role || '');
      if (!role) return '<span class="reason-none">—</span>';
      return coreRoleBadgeHTML(role);
    }
  };

  const DETAIL_KAWEI_COLUMN = {
    key: 'kawei', label: '卡位', type: 'text', cls: 'kawei-col',
    render: function (r) {
      const profile = corePoolProfiles()[r.code] || {};
      const source = Object.assign({}, profile, r.core || {});
      if (!source.first_seal && source.open_times == null && source.seal_quality == null && !r.first_seal && r.open_times == null) {
        return '<span class="reason-none">—</span>';
      }
      const text = coreKaweiText(source, r);
      const title = coreKaweiTitle(source, r);
      return '<span class="kawei-cell" title="' + esc(title) + '">' + esc(text.replace(/^卡位 /, '')) + '</span>';
    }
  };

  const DETAIL_CORE_KEYS = ['code', 'name', 'consecutive', 'theme', 'reason', 'seal_amount', 'turnover', 'pct_chg'];

  function detailColumns() {
    const data = state.data || {};
    const zt = Array.isArray(data.zt_detail) ? data.zt_detail : [];
    const hasReason = zt.some(function (row) {
      return row && (row.reason != null || row.limit_up_type != null || row.is_again_limit != null);
    });
    let cols = DETAIL_BASE_COLUMNS.slice();
    if (hasReason) {
      const themeIdx = cols.findIndex(function (col) { return col.key === 'theme'; });
      cols.splice(themeIdx >= 0 ? themeIdx + 1 : cols.length, 0, DETAIL_REASON_COLUMN);
    }
    const hasRisk = zt.some(function (row) { return row && row.risk; });
    const hasLhb = zt.some(function (row) { return row && row.lhb; });
    if (state.moreFields && hasRisk) {
      const consIdx0 = cols.findIndex(function (col) { return col.key === 'consecutive'; });
      cols.splice(consIdx0 >= 0 ? consIdx0 + 1 : cols.length, 0, DETAIL_RISK_COLUMN);
    }
    const hasCore = zt.some(function (row) { return row && row.core; });
    if (state.moreFields && hasLhb) {
      const riskIdx = cols.findIndex(function (col) { return col.key === 'risk'; });
      if (riskIdx >= 0) cols.splice(riskIdx + 1, 0, DETAIL_LHB_COLUMN);
      else {
        const consIdx1 = cols.findIndex(function (col) { return col.key === 'consecutive'; });
        cols.splice(consIdx1 >= 0 ? consIdx1 + 1 : cols.length, 0, DETAIL_LHB_COLUMN);
      }
    }
    if (state.moreFields && hasCore) {
      const consIdx = cols.findIndex(function (col) { return col.key === 'consecutive'; });
      cols.splice(consIdx >= 0 ? consIdx + 1 : cols.length, 0, DETAIL_CORE_COLUMN);
      const profileMap = corePoolProfiles();
      const hasRole = zt.some(function (row) {
        if (!row) return false;
        const profile = profileMap[row.code] || {};
        const tier = (row.core && row.core.tier) || profile.tier || '';
        return !!coreRoleDisplay(tier, (row.core && row.core.role) || profile.role);
      });
      const hasKaweiData = zt.some(function (row) {
        if (!row) return false;
        const profile = profileMap[row.code] || {};
        const source = Object.assign({}, profile, row.core || {});
        if (source.first_seal || (source.open_times != null) || (source.seal_quality != null) || (source.early_seal != null)) return true;
        return !!(row.first_seal || row.open_times != null || row.seal_ratio != null);
      });
      const coreIdx = cols.findIndex(function (col) { return col.key === 'core'; });
      let insertAt = coreIdx >= 0 ? coreIdx + 1 : cols.length;
      if (hasRole) { cols.splice(insertAt, 0, DETAIL_ROLE_COLUMN); insertAt += 1; }
      if (hasKaweiData) { cols.splice(insertAt, 0, DETAIL_KAWEI_COLUMN); }
    }
    if (!state.moreFields) {
      const core = cols.filter(function (col) { return DETAIL_CORE_KEYS.indexOf(col.key) >= 0; });
      if (core.length) cols = core;
    }
    return cols;
  }

  /* ============================================================
   * 4. 数据加载
   * ============================================================ */
  function setSource(source) {
    const badge = $('source-badge');
    if (!badge) return;
    badge.classList.remove('ok', 'file', 'err');
    if (source === 'api') {
      badge.textContent = 'API 实时';
      badge.classList.add('ok');
      badge.title = '数据来源：/api/dashboard?date=' + encodeURIComponent(state.currentDate);
    } else if (source === 'file') {
      badge.textContent = '本地 JSON';
      badge.classList.add('file');
      badge.title = 'API 不可用，已回退静态文件 data/latest.json';
    } else if (source === 'error') {
      badge.textContent = '加载失败';
      badge.classList.add('err');
      badge.title = '数据加载失败';
    } else {
      badge.textContent = '加载中';
      badge.title = '正在加载数据';
    }
    state.source = source;
  }

  function showError(message) {
    const banner = $('error-banner');
    if (!banner) return;
    banner.hidden = false;
    banner.textContent = '⚠ ' + message;
  }

  function hideError() {
    const banner = $('error-banner');
    if (banner) banner.hidden = true;
  }

  async function loadDashboard(date) {
    const target = date || 'latest';
    state.currentDate = target;
    setSource('loading');
    let data = null;
    let source = '';
    const apiUrl = '/api/dashboard?date=' + encodeURIComponent(target);
    try {
      const resp = await fetch(apiUrl, { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      data = await resp.json();
      source = 'api';
    } catch (apiErr) {
      const rel = target === 'latest' ? 'data/latest.json' : 'data/daily/' + encodeURIComponent(target) + '.json';
      try {
        const resp2 = await fetch(rel + (rel.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
        if (!resp2.ok) throw new Error('HTTP ' + resp2.status);
        data = await resp2.json();
        source = 'file';
      } catch (fileErr) {
        setSource('error');
        throw new Error(
          '数据加载失败：API 与本地 JSON 均不可用（' + apiErr.message + ' / ' + fileErr.message +
          '）。请确认已通过 ./run.sh server.py --port 8788 启动本地服务后访问 http://127.0.0.1:8788/'
        );
      }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      setSource('error');
      throw new Error('数据格式异常：JSON 顶层不是对象');
    }
    state.data = data;
    hideError();
    renderAll(source);
    return data;
  }

  async function loadDates() {
    const nav = $('date-nav');
    const sel = $('date-select');
    if (!nav || !sel) return;
    if (state.staticMode) { nav.hidden = true; return; }
    let dates = [];
    try {
      const resp = await fetch('/api/dates', { cache: 'no-store' });
      if (resp.ok) {
        const json = await resp.json();
        dates = Array.isArray(json.dates) ? json.dates.filter(Boolean) : [];
      }
    } catch (err) {
      dates = [];
    }
    if (!dates.length) {
      nav.hidden = true;
      return;
    }
    nav.hidden = false;
    const latest = state.data && state.data.date ? state.data.date : dates[0];
    const opts = ['<option value="latest">最新 · ' + esc(latest) + '</option>'];
    dates.forEach(function (d) {
      opts.push('<option value="' + esc(d) + '">' + esc(d) + '</option>');
    });
    sel.innerHTML = opts.join('');
    sel.value = state.currentDate === 'latest' ? 'latest' : (dates.indexOf(state.currentDate) >= 0 ? state.currentDate : 'latest');
  }

  /* ---------- P1 扩展数据：盘前竞价 / 后验统计 ---------- */
  /** 依次尝试多个 URL，全部失败返回 null（不抛错，页面降级为空态） */
  async function fetchFirstJson(urls) {
    for (let i = 0; i < urls.length; i += 1) {
      try {
        const resp = await fetch(urls[i], { cache: 'no-store' });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return await resp.json();
      } catch (err) {
        console.warn('[ashare] 加载失败（将尝试下一个来源）：' + urls[i], err && err.message ? err.message : err);
      }
    }
    return null;
  }

  async function loadExtras() {
    const results = await Promise.all([
      fetchFirstJson(['data/auction.json', '/api/auction']),
      fetchFirstJson(['data/backtest.json', '/api/backtest'])
    ]);
    state.auction = results[0];
    state.backtest = results[1];
    state.extrasLoaded = true;
    safe('盘前竞价', renderAuction);
    safe('后验统计', renderBacktest);
  }

  /* ============================================================
   * 5. 渲染主入口
   * ============================================================ */
  function safe(label, fn) {
    try {
      fn();
    } catch (err) {
      state.renderErrors.push(label);
      console.error('[ashare] 「' + label + '」渲染失败：', err);
    }
  }

  function renderAll(source) {
    const d = state.data || {};
    state.renderErrors = [];
    state.spaceCodes = new Set(getSpaceStocks(d.ladder).map(function (s) { return s.code; }));
    state.ztCodes = new Set((Array.isArray(d.zt_detail) ? d.zt_detail : []).map(function (r) { return r && r.code; }).filter(Boolean));
    document.body.dataset.state = 'loading';

    safe('顶部信息', function () { renderHeaderMeta(d, source); });
    safe('情绪节点', function () { renderSentiment(d.sentiment || {}); });
    safe('关键指标', function () { renderKpis(d.sentiment || {}); });
    safe('题材脉冲', function () { renderThemePulse(); });
    safe('总览趋势', renderOverviewTrends);
    safe('核心池', function () { renderCorePool(); });
    safe('复盘流程', function () { renderReview(); });
    if (typeof v4AfterRender === 'function') setTimeout(v4AfterRender, 0);
    safe('隔夜映射', function () { renderOvernight(); });
    safe('风险角标', function () { renderRiskBadge(); });
    safe('连板梯队', function () { renderLadder(d.ladder || {}); });
    safe('信号预览', function () { renderSignalPreview(); });
    safe('形态信号', function () { renderSignals(d.signals || {}); });
    safe('题材评分', function () { renderThemeRating(); });
    safe('题材族', function () { renderFamilies(); });
    safe('题材族水温', renderThemeTemperature);
    safe('题材核心股', function () { renderCoreThemes(); });
    safe('断板观察池', function () { renderBrokenPool(); });
    safe('轮动候选', function () { renderRotation(); });
    safe('事件驱动', function () { renderEvents(); });
    safe('风险雷达', function () { renderRisk(); });
    safe('龙虎榜', function () { renderLhb(); });
    state.trendRendered = false;
    safe('成交额梯队', function () { renderTiers(d.amount_tiers || []); });
    safe('成交额 Top50', function () { renderRank(d.amount_rank || []); });
    safe('人气榜', function () { renderHotRank(); });
    safe('财联社快讯', function () { renderNews(); });
    if (state.extrasLoaded) {
      safe('盘前竞价', function () { renderAuction(); });
      safe('后验统计', function () { renderBacktest(); });
    }
    safe('涨停明细', function () {
      renderDetailOptions();
      renderDetail();
    });
    safe('页脚', function () { renderFooter(d); });
    safe('多源校验', function () { renderChecks(); });

    const amountFoldMeta = $('amount-fold-meta');
    if (amountFoldMeta) {
      amountFoldMeta.textContent = '成交额 ' + fmtAmount((d.sentiment && d.sentiment.breadth && d.sentiment.breadth.total_amount)) +
        ' · Top' + String((Array.isArray(d.amount_rank) ? d.amount_rank.length : 0));
    }
    if (state.activePage === 'stats') {
      safe('情绪趋势', function () { renderTrend(d.sentiment || {}); });
      state.trendRendered = true;
    }

    document.body.dataset.state = 'ready';
    if (state.renderErrors.length) {
      showError('部分模块渲染失败：' + state.renderErrors.join('、') + '（详见控制台）');
    } else {
      hideError();
    }
    document.title = (d.date || '') + ' 龙头复盘 · A 股情绪看板';
  }

  function renderHeaderMeta(d, source) {
    $('trade-date').textContent = d.date || '—';
    $('trade-date').title = '数据交易日：' + (d.date || '—');
    setSource(source);
    if (source === 'file') applyStaticMode('API 不可用，回退本地 data/latest.json');
  }

  /* ============================================================
   * 6. 顶部：情绪节点 + 指标卡
   * ============================================================ */
  function renderSentiment(sentiment) {
    // 情绪结构：标题行只留 严重度 + 赚钱/亏钱/综合 chips；severity_note 长句移入 title
    const sd = (sentiment && sentiment.score_detail && typeof sentiment.score_detail === 'object') ? sentiment.score_detail : null;
    const chip = $('sev-chip');
    const brief = $('sev-brief');
    if (!chip) return;
    const head = chip.closest('.ov-market-head');
    if (!sd || sd.severity == null) {
      chip.hidden = true;
      if (brief) brief.textContent = '';
      if (head) head.removeAttribute('title');
      return;
    }
    const sev = String(sd.severity || '—');
    const sevCls = sev === '重' ? 'heavy' : sev === '中' ? 'mid' : 'light';
    const comp = (toNum(sd.loss) != null && toNum(sd.earn) != null) ? (toNum(sd.loss) * 0.6 + (100 - toNum(sd.earn)) * 0.4) : null;
    const note = sd.severity_note || ('严重度 ' + sev + (comp == null ? '' : '（综合 ' + comp.toFixed(0) + '）'));
    chip.hidden = false;
    chip.className = 'sev-chip sev-' + sevCls;
    chip.textContent = '严重度 ' + sev;
    chip.title = note;
    if (head) head.title = note;
    if (brief) {
      brief.textContent = '赚钱 ' + (toNum(sd.earn) == null ? '—' : fmtNum(sd.earn, 1)) +
        ' / 亏钱 ' + (toNum(sd.loss) == null ? '—' : fmtNum(sd.loss, 1)) +
        ' · 综合 ' + (comp == null ? '—' : comp.toFixed(0));
      brief.title = note;
    }
  }

  function findSpaceStock(ladder) {
    const spaces = getSpaceStocks(ladder);
    return spaces.length ? spaces[0] : null;
  }

  function getSpaceStocks(ladder) {
    const out = [];
    if (!ladder || !Array.isArray(ladder.levels)) return out;
    ladder.levels.forEach(function (level) {
      (level && Array.isArray(level.stocks) ? level.stocks : []).forEach(function (stock) {
        if (stock && stock.is_space) out.push(stock);
      });
    });
    return out;
  }

  function renderKpis(sentiment) {
    const d = state.data || {};
    const b = (sentiment && sentiment.breadth) || {};
    const cont = (sentiment && sentiment.continuation) || {};
    const sd = (sentiment && sentiment.score_detail) || {};
    const prev = (sentiment && sentiment.prev_zt) || {};
    const yzt = (cont.yesterday_zt && typeof cont.yesterday_zt === 'object') ? cont.yesterday_zt : { n: prev.count, avg_pct: prev.avg_pct, red_rate: prev.red_rate };
    const lb = (cont.prev_lianban && typeof cont.prev_lianban === 'object') ? cont.prev_lianban : {};
    const promote = (Array.isArray(cont.promote) && cont.promote.length) ? cont.promote : (Array.isArray(prev.promote) ? prev.promote : []);
    const bigLoss = (cont.blown_big_loss && typeof cont.blown_big_loss === 'object') ? cont.blown_big_loss : null;
    const step4 = (((d.review_flow || {}).step4_breadth) || {});
    const cur = step4.current || {};
    const indexes = Array.isArray(b.indexes) ? b.indexes : [];
    const sh = indexes.find(function (i) { return i && (i.code === 'sh000001' || i.name === '上证指数'); }) || indexes[0] || null;
    let cyb = indexes.find(function (i) { return i && (i.code === 'sz399006' || /创业板/.test(i.name || '')); });
    let kc = indexes.find(function (i) { return i && (i.code === 'sh000688' || /科创50/.test(i.name || '')); });
    if (!cyb || !kc) {
      const s1Items = (Array.isArray(((d.review_flow || {}).step1_index || {}).items)) ? d.review_flow.step1_index.items : [];
      if (!cyb) cyb = s1Items.find(function (i) { return i && /创业板/.test(i.name || ''); }) || null;
      if (!kc) kc = s1Items.find(function (i) { return i && /科创50/.test(i.name || ''); }) || null;
    }
    const promoteText = promote.length
      ? promote.map(function (p) { return fmtInt(p.from) + '进' + fmtInt(p.to) + ' ' + fmtInt(p.hit) + '/' + fmtInt(p.n); }).join(' · ')
      : '';
    const bigLossRate = bigLoss && toNum(bigLoss.rate) != null ? fmtRateSmart(bigLoss.rate) : '—';
    const bigLossSub = bigLoss
      ? '大面 ' + fmtInt(bigLoss.n) + '/' + fmtInt(bigLoss.blown) + ' · 炸板率 ' + fmtRateSmart(b.blown_rate)
      : '炸板率 ' + fmtRateSmart(b.blown_rate);
    const shPct = sh ? toNum(sh.pct_chg) : null;
    const idxSub = [cyb ? '创业板指 ' + fmtPct(cyb.pct_chg) : '', kc ? '科创50 ' + fmtPct(kc.pct_chg) : ''].filter(Boolean).join(' · ');
    const indexTitle = indexes.map(function (i) { return (i.name || i.code) + ' ' + fmtNum(i.close, 2) + ' ' + fmtPct(i.pct_chg); }).join(' / ') || '指数数据待补齐';
    const severity = sd.severity != null ? String(sd.severity) : '—';
    const comp = (toNum(sd.loss) != null && toNum(sd.earn) != null) ? (toNum(sd.loss) * 0.6 + (100 - toNum(sd.earn)) * 0.4) : null;
    const sevCls = severity === '重' ? 'up' : severity === '轻' ? 'down' : '';
    const cards = [
      { label: '赚钱效应', accent: '#f2495c', cls: '', value: (toNum(sd.earn) == null ? '—' : fmtNum(sd.earn, 1)) + '<small>/100</small>', isNull: toNum(sd.earn) == null,
        sub: '涨 ' + fmtInt(b.up_count) + ' · >5% ' + fmtInt(cur.up5),
        title: '赚钱效应 0-100：涨停 / 晋级 / 昨日溢价 / 红盘率 / 涨跌家数综合' },
      { label: '亏钱效应', accent: '#22c55e', cls: '', value: (toNum(sd.loss) == null ? '—' : fmtNum(sd.loss, 1)) + '<small>/100</small>', isNull: toNum(sd.loss) == null,
        sub: '跌 ' + fmtInt(b.down_count) + ' · >5% ' + fmtInt(cur.down5),
        title: '亏钱效应 0-100：跌停 / 跌>5% / 炸板 / 昨日涨停转负综合' },
      { label: '连板家数', accent: '#f2495c', cls: '',
        value: fmtInt(b.consecutive_count) + '<small>家</small>',
        sub: promoteText || ('首板 ' + fmtInt(b.first_board_count) + ' 家'),
        title: '分梯队晋级率：' + (promoteText || '—') + '；首板 ' + fmtInt(b.first_board_count) + ' 家；定义：昨日 k 板 → 今日 k+1 板（hit/n，仅统计昨日连板）' },
      { label: '昨日涨停溢价', accent: '#f2495c', cls: pctClass(yzt.avg_pct), isNull: toNum(yzt.avg_pct) == null,
        value: fmtPctSmart(yzt.avg_pct),
        sub: '红盘 ' + fmtRate(yzt.red_rate) + ' · n ' + fmtInt(yzt.n),
        title: '昨日（' + (cont.prev_date || prev.date || '—') + '）涨停股今日平均涨幅 / 红盘率 / 样本数' },
      { label: '昨日连板表现', accent: '#f2495c', cls: pctClass(lb.avg_pct), isNull: toNum(lb.avg_pct) == null,
        value: fmtPctSmart(lb.avg_pct),
        sub: '红盘 ' + fmtRate(lb.red_rate) + ' · 核按钮 ' + fmtInt(lb.nuke),
        title: '昨日连板（2板+，n=' + fmtInt(lb.n) + '）今日平均涨幅 / 红盘率 / 核按钮（' + (lb.nuke_definition || '跌停或≤-9.5%') + '）' },
      { label: '炸板大面率', accent: '#f5b042', cls: '', value: bigLossRate, isNull: !bigLoss,
        sub: bigLossSub,
        title: (bigLoss && bigLoss.definition) || '炸板且收盘涨幅≤0 或 最高价→收盘回撤≥5% 的占比' },
      { label: '严重度', accent: severity === '重' ? '#f2495c' : severity === '中' ? '#f5b042' : '#22c55e', cls: sevCls,
        value: esc(severity),
        sub: '综合 ' + (comp == null ? '—' : comp.toFixed(0)),
        title: sd.severity_note || '严重度 轻/中/重（不改 0=冰点分档）' },
      { label: sh ? (sh.name || '指数') : '指数', accent: '#3b9cff', cls: pctClass(shPct), isNull: !sh,
        value: sh ? fmtPct(shPct) : '—',
        sub: idxSub || '指数数据待补齐',
        title: indexTitle }
    ];
    $('kpi-grid').innerHTML = cards.map(function (card) {
      return '<div class="kpi' + (card.isNull ? ' is-null' : '') + '" style="--accent:' + card.accent + '" title="' + esc(card.title) + '">' +
        '<span class="kpi-label">' + esc(card.label) + '</span>' +
        '<span class="kpi-value ' + (card.cls || '') + '">' + card.value + '</span>' +
        '<span class="kpi-sub">' + card.sub + '</span>' +
        '</div>';
    }).join('');
  }

  /* ============================================================
   * 7. 连板梯队
   * ============================================================ */
  function renderLadder(ladder) {
    const levels = (ladder && Array.isArray(ladder.levels) ? ladder.levels.slice() : [])
      .sort(function (a, b) { return (toNum(b.boards) || 0) - (toNum(a.boards) || 0); });
    const broken = Array.isArray(ladder && ladder.broken) ? ladder.broken : [];
    const body = $('ladder-body');
    const meta = $('ladder-meta');
    if (meta) meta.textContent = '最高 ' + fmtInt(ladder && ladder.max_boards) + ' 板 · 断板 ' + broken.length + ' 只';

    if (!levels.length) {
      body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无连板梯队</div>' +
        '<div class="empty-sub">今日涨停池为空，或数据仍在生成中。</div></div>';
      return;
    }
    const renderLevel = function (level) {
      const stocks = (Array.isArray(level.stocks) ? level.stocks.slice() : []).sort(function (a, b) {
        return (toNum(b.seal_amount) || 0) - (toNum(a.seal_amount) || 0);
      });
      const boards = toNum(level.boards) || 0;
      return '<div class="ladder-group">' +
        '<div class="ladder-group-head">' +
        '<span class="board-badge b' + Math.min(boards, 4) + '">' + fmtInt(boards) + '板</span>' +
        '<span class="ladder-count">' + stocks.length + ' 只</span>' +
        '<span class="ladder-rule"></span>' +
        '</div>' +
        '<div class="ladder-stocks">' + stocks.map(stockCardHTML).join('') + '</div>' +
        '</div>';
    };
    const mainLevels = levels.filter(function (level) { return (toNum(level.boards) || 0) >= 4; });
    const otherLevels = levels.filter(function (level) { return (toNum(level.boards) || 0) < 4; });
    let html = mainLevels.map(renderLevel).join('');
    if (!mainLevels.length) {
      html += '<div class="ladder-empty">今日无 4 板以上高标，空间板高度 = ' + fmtInt(ladder && ladder.max_boards) + ' 板</div>';
    }
    if (otherLevels.length) {
      const otherCount = otherLevels.reduce(function (n, level) { return n + (Array.isArray(level.stocks) ? level.stocks.length : 0); }, 0);
      html += '<details class="ladder-more"><summary>其余梯队 ' + otherLevels.length + ' 档 · ' + otherCount + ' 只（点击展开）</summary>' +
        otherLevels.map(renderLevel).join('') + '</details>';
    }
    if (broken.length) {
      html += '<details class="broken-fold"><summary>断板 / 炸板 <span class="broken-count">' + broken.length + '</span> 只（点击展开）</summary>' +
        '<div class="broken-list">' + broken.map(function (item) {
          return '<div class="broken-item">' +
            '<span class="broken-name">' + esc(item.name) + '</span>' +
            '<span class="broken-code">' + esc(item.code) + '</span>' +
            '<span class="tag">' + fmtInt(item.boards) + '板</span>' +
            '<span class="broken-reason">' + esc(item.reason || '断板') + '</span>' +
            '</div>';
        }).join('') + '</div></details>';
    }
    body.innerHTML = html;
  }

  function stockCardHTML(stock) {
    const isSpace = !!stock.is_space;
    const tags = (Array.isArray(stock.tags) ? stock.tags : []).map(function (tag) {
      return '<span class="tag">' + esc(tag) + '</span>';
    }).join('');
    const riskHTML = riskChipsHTML(stock.code, null, { max: 2, cls: 'stk-risk-chips' });
    return '<div class="stk' + (isSpace ? ' is-space' : '') + '" data-code="' + esc(stock.code || '') + '" data-name="' + esc(stock.name || '') + '">' +
      '<div class="stk-head">' +
      '<span class="stk-name" title="' + esc(stock.name) + '">' + esc(stock.name) + '</span>' +
      '<span class="stk-code">' + esc(stock.code) + '</span>' +
      (isSpace ? '<span class="tag tag-space">空间板</span>' : '') +
      tags +
      (stock.zt_stat ? '<span class="stk-stat">' + esc(stock.zt_stat) + '</span>' : '') +
      '</div>' +
      (riskHTML ? '<div class="stk-risk">' + riskHTML + '</div>' : '') +
      '<div class="stk-meta">' +
      '<span title="首封时间"><i>首封</i>' + esc(stock.first_seal || '—') + '</span>' +
      '<span title="封单额"><i>封单</i>' + fmtMoney(stock.seal_amount) + '</span>' +
      '<span title="封成比 = 封单额 / 成交额"><i>封成比</i>' + fmtRate(stock.seal_ratio) + '</span>' +
      '<span title="换手率"><i>换手</i>' + fmtPctRaw(stock.turnover) + '</span>' +
      '<span title="流通市值"><i>流通</i>' + fmtAmount(stock.float_mktcap) + '</span>' +
      '<span title="所属板块"><i>板块</i>' + esc(stock.industry || '—') + '</span>' +
      '</div>' +
      '</div>';
  }

  /* ============================================================
   * 8. 板块主线（行业 / 概念题材）
   * ============================================================ */
  function ladderBlocksHTML(ladder, maxB) {
    const blocks = [];
    for (let i = 0; i < maxB; i += 1) {
      const n = toNum(ladder[i]) || 0;
      const opacity = n > 0 ? Math.min(0.96, 0.34 + n * 0.13) : 0;
      blocks.push('<i class="' + (n > 0 ? 'on' : '') + '"' + (n > 0 ? ' style="--op:' + opacity.toFixed(2) + '"' : '') + ' title="' + (i + 1) + '板 ' + n + ' 家"></i>');
    }
    return blocks;
  }

  function sectorRowHTML(sector, index) {
    const ladder = Array.isArray(sector.ladder) ? sector.ladder : [];
    const maxB = Math.max(toNum(sector.max_boards) || 0, ladder.length, 1);
    const blocks = ladderBlocksHTML(ladder, maxB);
    const leader = sector.leader || {};
    const leaderText = leader.name
      ? '龙头 ' + leader.name + (leader.consecutive != null ? ' ' + leader.consecutive + '板' : '')
      : '龙头 —';
    const pctPart = sector.pct_chg != null
      ? '<span class="' + pctClass(sector.pct_chg) + '">' + fmtPct(sector.pct_chg) + '</span>'
      : '';
    return '<button type="button" class="sector-row" data-sector="' + esc(sector.name) + '" title="点击按「' + esc(sector.name) + '」筛选底部涨停明细">' +
      '<div class="sr-top">' +
      '<span class="sr-rank">' + (index + 1) + '</span>' +
      '<span class="sr-name">' + esc(sector.name) + '</span>' +
      '<span class="sr-leader">' + esc(leaderText) + ' ' + pctPart + '</span>' +
      '<span class="sr-count">' + fmtInt(sector.zt_count) + '<small>涨停</small></span>' +
      '</div>' +
      '<div class="sr-bottom">' +
      '<div class="ladder-blocks" title="梯队完整度：1 板 → 最高板 连续有人档数">' + blocks.join('') + '</div>' +
      '<span class="sr-complete" title="梯队完整度 = 1..最高板 连续有人的档数">完整度 ' + fmtInt(sector.ladder_complete) + '/' + maxB + '</span>' +
      '<span class="sr-amount">' + fmtAmount(sector.amount) + '</span>' +
      '</div>' +
      '</button>';
  }

  function themeRowHTML(theme, index) {
    const ladder = Array.isArray(theme.ladder) ? theme.ladder : [];
    const maxB = Math.max(toNum(theme.max_boards) || 0, ladder.length, 1);
    const blocks = ladderBlocksHTML(ladder, maxB);
    const leader = theme.leader || {};
    const stocks = Array.isArray(theme.stocks) ? theme.stocks : [];
    const leaderStock = leader.code ? stocks.find(function (st) { return st && st.code === leader.code; }) : null;
    const leaderText = leader.name
      ? '龙头 ' + leader.name + (leaderStock && leaderStock.consecutive ? ' ' + leaderStock.consecutive + '板' : '')
      : '龙头 —';
    const avg = toNum(theme.avg_pct);
    const avgPart = avg != null ? '<span class="' + pctClass(avg) + '">' + fmtPct(avg) + '</span>' : '';
    const rank = toNum(theme.rank) != null ? toNum(theme.rank) : index + 1;
    const members = theme.member_count != null ? '成员 ' + fmtInt(theme.member_count) : '成员 —';
    const metaBits = [];
    if (theme.limit_up_num != null) metaBits.push('<span class="tm-item">板块涨停 <b>' + fmtInt(theme.limit_up_num) + '</b></span>');
    if (theme.continuous_plate_num != null) metaBits.push('<span class="tm-item">连板 <b>' + fmtInt(theme.continuous_plate_num) + '</b></span>');
    if (theme.high) metaBits.push('<span class="tm-item">' + esc(String(theme.high)) + '</span>');
    if (theme.days != null) metaBits.push('<span class="tm-item">活跃 <b>' + fmtInt(theme.days) + '</b> 天</span>');
    if (theme.source) {
      const sourceText = typeof theme.source === 'string' && theme.source.indexOf('ths') === 0
        ? 'THS'
        : (theme.source === 'tencent' ? '腾讯' : String(theme.source));
      metaBits.push('<span class="tm-source">' + esc(sourceText) + '</span>');
    }
    const themeMeta = metaBits.length ? '<div class="theme-meta">' + metaBits.join('') + '</div>' : '';
    const title = '题材「' + theme.name + '」 · 涨停 ' + fmtInt(theme.zt_count) + ' 家' +
      (theme.member_count != null ? ' / 成员 ' + fmtInt(theme.member_count) : '') +
      (avg != null ? ' / 平均 ' + fmtPct(avg) : '') +
      (theme.zt_ratio != null ? ' / 涨停占比 ' + fmtRate(theme.zt_ratio) : '') +
      ' · 点击按题材筛选涨停明细（' + stocks.length + ' 只涨停股）';
    return '<button type="button" class="sector-row theme-row" data-theme="' + esc(theme.name) + '" title="' + esc(title) + '">' +
      '<div class="sr-top">' +
      '<span class="sr-rank">' + fmtInt(rank) + '</span>' +
      '<span class="sr-name" title="' + esc(theme.name) + '">' + esc(theme.name) + '</span>' +
      '<span class="sr-leader">' + esc(leaderText) + ' ' + avgPart + '</span>' +
      '<span class="sr-count">' + fmtInt(theme.zt_count) + '<small>涨停</small></span>' +
      '</div>' +
      '<div class="sr-bottom">' +
      '<div class="ladder-blocks" title="题材内连板梯队：1 板 → 最高板">' + blocks.join('') + '</div>' +
      '<span class="sr-complete" title="梯队完整度 = 1..最高板 连续有人的档数">完整度 ' + fmtInt(theme.ladder_complete) + '/' + maxB + '</span>' +
      '<span class="sr-amount" title="概念成员数">' + esc(members) + '</span>' +
      '</div>' +
      themeMeta +
      '</button>';
  }

  function renderSectors(sectors, themes) {
    const body = $('sectors-body');
    const tabsEl = $('sector-tabs');
    const hasThemesField = Array.isArray(themes);
    const industryList = (Array.isArray(sectors) ? sectors.slice() : []).sort(function (a, b) {
      return (toNum(b.zt_count) || 0) - (toNum(a.zt_count) || 0);
    });
    const themeList = hasThemesField ? themes.slice().sort(function (a, b) {
      const ra = toNum(a.rank);
      const rb = toNum(b.rank);
      if (ra != null && rb != null && ra !== rb) return ra - rb;
      return (toNum(b.zt_count) || 0) - (toNum(a.zt_count) || 0);
    }) : [];

    // 旧口径 JSON 无 themes 字段：隐藏切换、回退行业；历史日切换后失效的题材筛选自动清除
    if (!hasThemesField) {
      if (state.sectorTab === 'theme') state.sectorTab = 'industry';
      if (state.themeFilter) state.themeFilter = null;
    } else if (state.themeFilter && !themeList.some(function (t) { return t && t.name === state.themeFilter.name; })) {
      state.themeFilter = null;
    }

    if (tabsEl) {
      if (!hasThemesField) {
        tabsEl.hidden = true;
        tabsEl.innerHTML = '';
      } else {
        tabsEl.hidden = false;
        const tabs = [
          { key: 'industry', label: '行业', count: industryList.length },
          { key: 'theme', label: '题材', count: themeList.length }
        ];
        tabsEl.innerHTML = tabs.map(function (tab) {
          const active = state.sectorTab === tab.key;
          return '<button type="button" class="sector-tab' + (active ? ' active' : '') + '" role="tab" aria-selected="' + active + '" data-tab="' + tab.key + '">' +
            tab.label + '<span class="sector-tab-count' + (tab.count > 0 ? ' has-data' : '') + '">' + tab.count + '</span></button>';
        }).join('');
        Array.prototype.forEach.call(tabsEl.querySelectorAll('.sector-tab'), function (btn) {
          btn.addEventListener('click', function () {
            if (state.sectorTab === btn.dataset.tab) return;
            state.sectorTab = btn.dataset.tab;
            renderSectors(sectors, themes);
          });
        });
      }
    }

    if (state.sectorTab === 'theme') {
      setSectorSourceBadge(themeSourceInfo(themeList));
      $('sectors-meta').textContent = themeList.length + ' 个题材 · 按热度排名';
      if (!themeList.length) {
        body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无题材数据</div>' +
          '<div class="empty-sub">该交易日未生成概念题材榜（旧口径 JSON 无 themes 字段），可切换「行业」查看。</div></div>';
        return;
      }
      body.innerHTML = themeList.map(themeRowHTML).join('');
      Array.prototype.forEach.call(body.querySelectorAll('.theme-row'), function (row) {
        row.addEventListener('click', function () { selectTheme(row.dataset.theme); });
      });
      syncSectorHighlight();
      return;
    }

    setSectorSourceBadge(industrySourceInfo(industryList));
    $('sectors-meta').textContent = industryList.length + ' 个板块 · 按涨停家数';
    if (!industryList.length) {
      body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无板块数据</div>' +
        '<div class="empty-sub">涨停池为空或数据仍在生成中。</div></div>';
      return;
    }
    body.innerHTML = industryList.map(sectorRowHTML).join('');
    Array.prototype.forEach.call(body.querySelectorAll('.sector-row'), function (row) {
      row.addEventListener('click', function () { selectSector(row.dataset.sector); });
    });
    syncSectorHighlight();
  }

  function syncSectorHighlight() {
    Array.prototype.forEach.call(document.querySelectorAll('.sector-row'), function (row) {
      if (row.classList.contains('theme-row')) {
        row.classList.toggle('is-active', !!state.themeFilter && row.dataset.theme === state.themeFilter.name);
      } else {
        row.classList.toggle('is-active', !!state.sector && row.dataset.sector === state.sector);
      }
    });
  }

  function scrollDetailIntoView() {
    const panel = $('panel-detail');
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    if (rect.top > window.innerHeight - 60 || rect.bottom < 60) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function selectSector(name) {
    if (!name) return;
    state.sector = state.sector === name ? '' : name;
    if (state.themeFilter) state.themeFilter = null;
    const select = $('detail-sector');
    if (select) select.value = state.sector;
    syncSectorHighlight();
    renderDetail();
    scrollDetailIntoView();
  }

  function selectTheme(name) {
    if (!name) return;
    if (state.themeFilter && state.themeFilter.name === name) {
      state.themeFilter = null;
    } else {
      const data = state.data || {};
      const themes = Array.isArray(data.themes) ? data.themes : [];
      const theme = themes.find(function (t) { return t && t.name === name; });
      const codes = new Set();
      (theme && Array.isArray(theme.stocks) ? theme.stocks : []).forEach(function (st) {
        if (st && st.code) codes.add(st.code);
      });
      state.themeFilter = { name: name, codes: codes };
    }
    // 题材筛选与行业筛选互斥
    state.sector = '';
    const select = $('detail-sector');
    if (select) select.value = '';
    syncSectorHighlight();
    renderDetail();
    scrollDetailIntoView();
  }

  /* ============================================================
   * 9. 信号区（Tab + 空态 + 契约就绪结构）
   * ============================================================ */
  function signalRiskHTML(item) {
    if (!item) return '';
    const html = riskChipsHTML(item.code, { risk: item.risk, unlock: item.unlock, lhb: item.lhb }, { max: 2, cls: 'signal-risk-chips' });
    return html ? '<div class="signal-risk">' + html + '</div>' : '';
  }

  function signalCoreExtrasHTML(item) {
    if (!item || !item.core_tier) return '';
    const tierHTML = '<span class="sc-core-tier ' + coreTierClass(item.core_tier) + '" title="辨识度 ' + esc(item.core_tier) +
      (toNum(item.core_score) != null ? ' · 分 ' + toNum(item.core_score).toFixed(1) : '') + '">' + esc(item.core_tier) + '</span>';
    let extras = '';
    if (isCoreTier(item.core_tier)) {
      const profile = corePoolProfiles()[item.code];
      const info = coreResilienceInfo(profile || item);
      const resTitle = coreResilienceTitle(profile || item);
      if (info.weakResist) extras += '<span class="sc-res-tag weak" title="' + esc('弱市抗跌' + (resTitle ? ' · ' + resTitle : '')) + '">抗跌</span>';
      if (info.reversalLeadTag) extras += '<span class="sc-res-tag lead" title="' + esc('冰点领涨' + (resTitle ? ' · ' + resTitle : '')) + '">领涨</span>';
    }
    const role = coreRoleDisplay(item.core_tier, item.core_role || '');
    extras += role ? '<span class="sc-core-role ' + coreRoleClass(role) + '" title="地位标签：' + esc(role) + '">' + esc(role) + '</span>' : '';
    return tierHTML + extras;
  }

  function signalCounts(signals) {
    const counts = {};
    let total = 0;
    SIGNAL_TABS.forEach(function (tab) {
      const n = Array.isArray(signals && signals[tab.key]) ? signals[tab.key].length : 0;
      counts[tab.key] = n;
      total += n;
    });
    return { counts: counts, total: total };
  }

  function renderSignals(signals) {
    const hasCore = hasSignalCore(signals);
    const coreTools = $('signals-core-tools');
    const coreToggle = $('signals-core-only');
    if (coreTools) coreTools.hidden = !hasCore;
    if (coreToggle) coreToggle.checked = hasCore ? state.signalsCoreOnly : false;
    const allSummary = signalCounts(signals);
    const shown = visibleSignals(signals);
    const summary = signalCounts(shown);
    // 首次进入 / 切换交易日 / 切换核心过滤时，如果当前 Tab 无候选而其他分类有数据，自动切到第一个有数据的分类
    if (!summary.counts[state.signalTab] && summary.total > 0 && !state.signalTabTouched) {
      const firstWithData = SIGNAL_TABS.find(function (tab) { return summary.counts[tab.key] > 0; });
      if (firstWithData) state.signalTab = firstWithData.key;
    }
    renderSignalTabs(shown);
    renderSignalBody();
    const metaEl = $('signals-meta');
    if (metaEl) {
      if (hasCore && state.signalsCoreOnly) {
        metaEl.textContent = '只看核心：命中 ' + summary.total + ' / 全部 ' + allSummary.total + ' 条 · 五道闸';
      } else {
        metaEl.textContent = allSummary.total ? '命中 ' + allSummary.total + ' 条 · 五道闸' : '五道闸 · 盘后扫描';
      }
    }
  }

  function renderSignalTabs(signals) {
    const tabs = $('signal-tabs');
    const summary = signalCounts(signals);
    tabs.innerHTML = SIGNAL_TABS.map(function (tab) {
      const count = summary.counts[tab.key];
      const active = state.signalTab === tab.key;
      return '<button type="button" class="tab' + (active ? ' active' : '') + '" role="tab" aria-selected="' + active + '" data-tab="' + tab.key + '">' +
        tab.label + '<span class="tab-count' + (count > 0 ? ' has-data' : '') + '">' + count + '</span></button>';
    }).join('');
    Array.prototype.forEach.call(tabs.querySelectorAll('.tab'), function (btn) {
      btn.addEventListener('click', function () {
        state.signalTab = btn.dataset.tab;
        state.signalTabTouched = true;
        renderSignalTabs(visibleSignals(state.data ? state.data.signals : {}));
        renderSignalBody();
      });
    });
  }

  /* ============================================================
   * task-45：低吸观察池（dip_watch，非信号）
   * 仅展示，不改变 dip 信号列表 / 评分 / 共振 / 自动信号；缺 dip_watch 隐藏
   * ============================================================ */
  const DIP_WATCH_MODE_MAP = {
    ma60_pullback: '趋势大票回踩MA60',
    trend_big_pullback_ma60: '趋势大票回踩MA60',
    pullback_ma60: '趋势大票回踩MA60',
    deep_volume: '趋势大票深跌放量确认',
    trend_big_deep_volume: '趋势大票深跌放量确认',
    deep_drop_volume: '趋势大票深跌放量确认'
  };
  function dipWatchModeLabel(value) {
    if (value == null || value === '') return '低吸观察';
    const s = String(value);
    if (/[\u4e00-\u9fa5]/.test(s)) return s;
    if (DIP_WATCH_MODE_MAP[s]) return DIP_WATCH_MODE_MAP[s];
    if (/ma60|pullback|回踩/i.test(s)) return '趋势大票回踩MA60';
    if (/deep|volume|放量/i.test(s)) return '趋势大票深跌放量确认';
    return s;
  }
  function dipWatchStageLabel(stage) {
    if (stage == null || stage === '') return '';
    const s = String(stage);
    return STAGE_LABELS[s] || s;
  }
  function dipWatchSourceText(item) {
    if (!item) return '观察池（未成信号）';
    if (item.source === 'signal') return '已入低吸信号';
    const raw = String(item.drop_reason == null ? '' : item.drop_reason);
    const stageMatch = raw.match(/^stage[_-]([a-z]+)$/i);
    if (stageMatch) {
      const code = stageMatch[1].toLowerCase();
      return '阶段过滤：' + (STAGE_LABELS[code] || code);
    }
    return '观察池（未成信号）';
  }
  function dipWatchPctText(value) {
    const n = toNum(value);
    return n == null ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function dipWatchWinText(value) {
    const n = toNum(value);
    if (n == null) return '';
    return (n <= 1 ? n * 100 : n).toFixed(2) + '%';
  }
  function dipWatchTitle(item) {
    const parts = [];
    if (item.dip_mode) parts.push(dipWatchModeLabel(item.dip_mode));
    const stage = dipWatchStageLabel(item.stage);
    if (stage) parts.push('阶段 ' + stage);
    parts.push('来源 ' + dipWatchSourceText(item));
    if (item.close != null) parts.push('收 ' + fmtNum(item.close, 2));
    if (item.pct != null) parts.push('当日 ' + dipWatchPctText(item.pct));
    if (item.prior_gain != null) parts.push('前期涨幅 ' + dipWatchPctText(item.prior_gain));
    if (item.dd_from_peak != null) parts.push('距峰值 ' + dipWatchPctText(item.dd_from_peak));
    if (item.float_mktcap_yi != null) parts.push('流通市值 ' + fmtNum(item.float_mktcap_yi, 1) + ' 亿');
    parts.push(item.cross4 === true ? '一阳穿四线（观察标签，非信号）' : '未穿四线（观察标签，非信号）');
    if (item.drop_reason && item.source !== 'signal') parts.push('剔除原因 ' + String(item.drop_reason));
    return parts.join(' · ');
  }
  function dipWatchItemHTML(item) {
    const source = item.source === 'signal' ? 'signal' : 'dropped';
    const cross4 = item.cross4 === true;
    const pct = toNum(item.pct);
    const pctCls = pct == null ? '' : pct > 0 ? 'up' : pct < 0 ? 'down' : '';
    const stage = dipWatchStageLabel(item.stage);
    const sourceText = dipWatchSourceText(item);
    const bigChip = item.is_big_cap === true
      ? '<span class="dw-chip dw-big" title="大票（流通市值口径）">大票</span>'
      : item.is_big_cap === false
        ? '<span class="dw-chip" title="非大票">非大票</span>'
        : '';
    const crossChip = cross4
      ? '<span class="dw-chip dw-cross4-on" title="一阳穿四线（观察标签，非信号；口径 ' + esc(item.cross4_basis || 'A') + '）">一阳穿四线</span>'
      : '<span class="dw-chip dw-cross4-off" title="未穿四线（观察标签，非信号）">未穿四线</span>';
    return '<div class="dw-item" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" data-source="' + source + '" data-cross4="' + (cross4 ? '1' : '0') + '" title="' + esc(dipWatchTitle(item)) + '">' +
      '<div class="dw-main"><span class="dw-name">' + esc(item.name || '—') + '</span><span class="dw-code">' + esc(item.code || '') + '</span>' +
      (stage ? '<span class="dw-chip dw-stage" title="阶段标签">' + esc(stage) + '</span>' : '') +
      '<span class="dw-chip ' + (source === 'signal' ? 'dw-signal-src' : 'dw-reason') + '" title="' + esc(source === 'signal' ? '已进入低吸信号列表（仍仅观察展示）' : '来源 / 剔除原因：' + (item.drop_reason || '观察池')) + '">' + esc(sourceText) + '</span>' +
      bigChip + crossChip + '</div>' +
      '<div class="dw-side"><span class="dw-mode">' + esc(dipWatchModeLabel(item.dip_mode)) + '</span>' +
      '<span class="dw-pct ' + pctCls + '">' + (pct == null ? '—' : dipWatchPctText(pct)) + '</span></div>' +
      '</div>';
  }
  function dipWatchShadowHTML(dw) {
    const sh = (dw && dw.shadow && typeof dw.shadow === 'object') ? dw.shadow : null;
    if (!sh) return '';
    const n = toNum(sh.n);
    const cross4N = toNum(sh.cross4_n);
    const ex5All = toNum(sh.ex5_all);
    const winAll = toNum(sh.win_all);
    const ex5Cross4 = toNum(sh.ex5_cross4);
    const cross4SampleRaw = toNum(sh.cross4_n_ex5);
    const cross4Sample = cross4SampleRaw != null ? cross4SampleRaw : cross4N;
    const ex5No = toNum(sh.ex5_no_cross4);
    const winCross4 = toNum(sh.win_cross4 != null ? sh.win_cross4 : (sh.win_cross4_rate != null ? sh.win_cross4_rate : sh.cross4_win));
    const winNo = toNum(sh.win_no_cross4 != null ? sh.win_no_cross4 : (sh.win_no_cross4_rate != null ? sh.win_no_cross4_rate : sh.no_cross4_win));
    const bits = [];
    if (n != null) bits.push('观察池累计 ' + fmtInt(n) + ' 个');
    if (cross4N != null) bits.push('其中一阳穿四线 ' + fmtInt(cross4N) + ' 个');
    const resolvedN = toNum(sh.resolved_ex5_n);
    const noCrossN = toNum(sh.no_cross4_n_ex5);
    const exBits = [];
    if (ex5All != null) exBits.push('全部 ' + dipWatchPctText(ex5All) + (winAll != null ? '/胜率 ' + dipWatchWinText(winAll) : '') + (resolvedN != null ? '，样本 ' + fmtInt(resolvedN) : ''));
    if (ex5Cross4 != null || cross4Sample != null) {
      exBits.push('穿四线 ' + dipWatchPctText(ex5Cross4) + (winCross4 != null ? '/胜率 ' + dipWatchWinText(winCross4) : '') + (cross4Sample != null ? '，样本 ' + fmtInt(cross4Sample) : ''));
    }
    if (ex5No != null) exBits.push('未穿 ' + dipWatchPctText(ex5No) + (winNo != null ? '/胜率 ' + dipWatchWinText(winNo) : '') + (noCrossN != null ? '，样本 ' + fmtInt(noCrossN) : ''));
    if (exBits.length) bits.push('5日超额（' + exBits.join('；') + '）');
    if (!bits.length) return '';
    const noteText = String(sh.note || '');
    // 样本提示：穿四线已满5日样本 <5 → 「样本不足，仅作观察」；=5 或后端 note 明示小样本 → 「小样本，仅作观察」（不硬编码样本不足）
    const lowSample = cross4Sample != null && cross4Sample < 5;
    const smallSample = !lowSample && ((cross4Sample != null && cross4Sample <= 10) || /小样本|样本偏小/.test(noteText));
    const sampleText = lowSample ? '样本不足，仅作观察' : (smallSample ? '小样本，仅作观察' : '');
    const since = sh.since ? String(sh.since) : '';
    const asOf = sh.as_of ? String(sh.as_of) : (dw.date || '');
    const titleText = [
      noteText,
      (since || asOf) ? ('影子回填 ' + (since || '--') + ' ~ ' + (asOf || '--')) : '',
      resolvedN != null ? ('全部已满5日样本 ' + fmtInt(resolvedN) + ' 个；穿四线已满5日样本 ' + (cross4Sample == null ? '—' : fmtInt(cross4Sample)) + ' 个') : '',
      '仅作观察，不构成买入依据'
    ].filter(Boolean).join(' ｜ ');
    return '<div class="dip-watch-shadow" title="' + esc(titleText) + '">' +
      '<span class="dw-shadow-label">影子统计（非信号）</span>' +
      '<span class="dw-shadow-text">' + esc(bits.join(' · ')) + '</span>' +
      (sampleText ? '<span class="dw-chip dw-low-sample" title="一阳穿四线已满5日样本 ' + (cross4Sample == null ? '不足' : fmtInt(cross4Sample) + ' 个') + '，' + sampleText + '">' + sampleText + '</span>' : '') +
      '</div>';
  }
  function dipWatchHTML() {
    const dw = (state.data && state.data.dip_watch && typeof state.data.dip_watch === 'object') ? state.data.dip_watch : null;
    if (!dw) return '';
    const items = Array.isArray(dw.items) ? dw.items.filter(Boolean) : [];
    const listHTML = items.length
      ? '<div class="dw-list">' + items.map(dipWatchItemHTML).join('') + '</div>'
      : '<div class="dw-empty">今日无低吸观察候选</div>';
    const note = dw.note ? String(dw.note) : '';
    return '<section class="dip-watch" id="dip-watch" aria-label="低吸观察池（非信号）">' +
      '<div class="dip-watch-head"><h3 class="dip-watch-title">低吸观察池（非信号）</h3>' +
      '<span class="dip-watch-badge" title="仅观察：不进入评分 / 共振 / 自动信号；一阳穿四线为观察标签，不是信号">仅观察 · 非信号</span>' +
      '<span class="dip-watch-date">数据日 ' + esc(dw.date || '--') + '</span></div>' +
      '<p class="dip-watch-note">仅观察，不进入评分 / 共振 / 自动信号；一阳穿四线为观察标签，非信号，不构成买入依据。</p>' +
      (note ? '<p class="dip-watch-note dip-watch-origin" title="' + esc(note) + '">' + esc(note) + '</p>' : '') +
      listHTML +
      dipWatchShadowHTML(dw) +
      '</section>';
  }

  function renderSignalBody() {
    const body = $('signals-body');
    const signals = visibleSignals((state.data && state.data.signals) || {});
    const summary = signalCounts(signals);
    const tab = SIGNAL_TABS.find(function (t) { return t.key === state.signalTab; }) || SIGNAL_TABS[0];
    const list = Array.isArray(signals[tab.key]) ? signals[tab.key] : [];
    // task-45：低吸观察池（非信号）独立于 dip 信号，只作观察展示；不参与计数/评分/共振/自动信号
    const watchHTML = tab.key === 'dip' ? dipWatchHTML() : '';

    if (!list.length) {
      const others = SIGNAL_TABS.filter(function (t) {
        return t.key !== tab.key && summary.counts[t.key] > 0;
      }).map(function (t) { return t.label + ' ' + summary.counts[t.key]; });
      const finished = summary.total > 0;
      body.innerHTML = watchHTML + '<div class="empty-state">' +
        '<div class="radar"></div>' +
        '<div class="empty-title">' + esc(finished ? '本日无' + tab.label + '候选' : '信号计算中') + '</div>' +
        '<div class="empty-sub">' + esc(finished ? tab.doneDesc : tab.emptyDesc) + '</div>' +
        '<div class="empty-hint">' + (finished
          ? '其他分类有信号：' + esc(others.join(' · ')) + '（点击上方 Tab 查看）'
          : '数据就绪后自动渲染：score · 五道闸（红 / 黄 / 绿）· detail') + '</div>' +
        '</div>';
      return;
    }

    body.innerHTML = watchHTML + '<div class="signal-list">' + list.map(function (item) {
      return tab.key === 'resonance' ? resonanceCardHTML(item) : signalCardHTML(item, tab);
    }).join('') + '</div>';
    if (!body.dataset.drawerBound) {
      body.dataset.drawerBound = '1';
      body.addEventListener('click', function (event) {
        const card = event.target && event.target.closest ? event.target.closest('.signal-card') : null;
        if (card) v4OpenSignalDrawer(card);
      });
    }
  }

  function signalCardHTML(item, tab) {
    const score = toNum(item.score);
    const ringColor = score == null ? '#64748b' : score >= 75 ? '#f2495c' : score >= 60 ? '#f5b042' : '#3b9cff';
    const gates = Array.isArray(item.gates) ? item.gates : [];
    const gateHTML = gates.map(function (gate) {
      const status = STATUSES.indexOf(gate.status) >= 0 ? gate.status : 'gray';
      return '<div class="gate ' + status + '" title="' + esc(gate.text || '') + '">' +
        '<span class="gate-dot"></span>' +
        '<span class="gate-label">' + esc(gate.label || gate.key || '闸') + '</span>' +
        '<span class="gate-text">' + esc(gate.text || '—') + '</span>' +
        '</div>';
    }).join('');
    const detailParts = signalDetailParts(item.detail);
    const detailText = detailParts.join(' · ');
    const subParts = [];
    const industry = item.industry && item.industry !== '—' && item.industry !== '-' ? item.industry : null;
    if (industry) subParts.push(esc(industry));
    const consecutive = toNum(item.consecutive);
    if (consecutive != null && consecutive > 0) subParts.push(consecutive + '板');
    if (item.close != null) subParts.push('收 ' + fmtNum(item.close, 2));
    if (item.pct_chg != null) subParts.push('<span class="' + pctClass(item.pct_chg) + '">' + fmtPct(item.pct_chg) + '</span>');

    return '<article class="signal-card" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" data-score="' + (score == null ? '' : score.toFixed(1)) + '" data-kind="' + esc(tab.kind || '信号') + '">' +
      '<div class="sc-head">' +
      '<div class="score-ring" style="--p:' + (score == null ? 0 : clamp(score, 0, 100)) + ';--c:' + ringColor + '"><span>' + (score == null ? '—' : Math.round(score)) + '</span></div>' +
      '<div class="sc-title">' +
      '<div class="sc-name">' + esc(item.name || '—') + '<span class="sc-code">' + esc(item.code || '') + '</span>' +
        signalCoreExtrasHTML(item) + '</div>' +
      '<div class="sc-sub">' + subParts.join(' · ') + '</div>' +
      '</div>' +
      '<span class="sc-kind">' + esc(tab.kind) + '</span>' +
      '</div>' +
      signalRiskHTML(item) +
      (gateHTML ? '<div class="gates">' + gateHTML + '</div>' : '') +
      (detailParts.length
        ? '<div class="detail-line" title="' + esc(detailText) + '">' +
          detailParts.map(function (part) { return '<span class="detail-i">' + esc(part) + '</span>'; }).join('<span class="detail-sep"> · </span>') +
          '</div>'
        : '') +
      '</article>';
  }

  function resonanceCardHTML(item) {
    const score = toNum(item.score);
    const ringColor = score == null ? '#64748b' : score >= 75 ? '#f2495c' : score >= 60 ? '#f5b042' : '#3b9cff';
    const levels = item.levels || {};
    const levelHTML = ['stock', 'volume', 'sector', 'market'].map(function (key) {
      const status = STATUSES.indexOf(levels[key]) >= 0 ? levels[key] : 'gray';
      return '<span class="res-level ' + status + '"><i></i>' + (RES_LABELS[key] || key) + '</span>';
    }).join('');
    return '<article class="signal-card resonance" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" data-score="' + (score == null ? '' : score.toFixed(1)) + '" data-kind="共振">' +
      '<div class="sc-head">' +
      '<div class="score-ring" style="--p:' + (score == null ? 0 : clamp(score, 0, 100)) + ';--c:' + ringColor + '"><span>' + (score == null ? '—' : Math.round(score)) + '</span></div>' +
      '<div class="sc-title">' +
      '<div class="sc-name">' + esc(item.name || '—') + '<span class="sc-code">' + esc(item.code || '') + '</span>' +
        signalCoreExtrasHTML(item) + '</div>' +
      '<div class="sc-sub">四层共振评分</div>' +
      '</div>' +
      '<span class="sc-kind">共振</span>' +
      '</div>' +
      signalRiskHTML(item) +
      '<div class="res-levels">' + levelHTML + '</div>' +
      (item.text ? '<p class="res-text">' + esc(item.text) + '</p>' : '') +
      '</article>';
  }

  /** 从 detail 中挑选最有信息量的字段，返回摘要片段数组（最多 6 项） */
  function signalDetailParts(detail) {
    if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return [];
    const parts = [];
    const used = {};
    DETAIL_RULES.forEach(function (rule) {
      if (parts.length >= 6) return;
      for (let i = 0; i < rule.keys.length; i += 1) {
        const key = rule.keys[i];
        if (!used[key] && Object.prototype.hasOwnProperty.call(detail, key) && detail[key] != null) {
          used[key] = true;
          parts.push(rule.label + ' ' + rule.fmt(detail[key]));
          break;
        }
      }
    });
    return parts;
  }

  /* ============================================================
   * 10. 情绪趋势图（ECharts 优先，失败降级 SVG）
   * ============================================================ */
  /** 趋势第二根线：优先真实晋级率字段；否则用契约字段 prev_zt_avg_pct（昨日涨停溢价） */
  function trendLineSeries(rows) {
    const promote = rows.map(function (row) {
      const v = row.promote_rate != null ? row.promote_rate : row.promote_ratio;
      const n = toNum(v);
      return n == null ? null : Number((n * 100).toFixed(1));
    });
    if (promote.some(function (v) { return v != null; })) {
      return { name: '晋级率', data: promote, scale: false };
    }
    const premium = rows.map(function (row) {
      const n = toNum(row.prev_zt_avg_pct);
      return n == null ? null : Number(n.toFixed(2));
    });
    if (premium.some(function (v) { return v != null; })) {
      return { name: '昨日涨停溢价', data: premium, scale: true };
    }
    return null;
  }

  function renderTrend(sentiment) {
    const rows = (sentiment && Array.isArray(sentiment.trend) ? sentiment.trend.slice(-30) : [])
      .filter(function (row) { return row && row.date; });
    const box = $('trend-chart');
    const note = $('trend-note');
    const meta = $('trend-meta');

    if (!rows.length) {
      meta.textContent = '暂无数据';
      note.textContent = '';
      if (state.chart) {
        state.chart.dispose();
        state.chart = null;
      }
      box.innerHTML = '<div class="empty-state"><div class="empty-title">暂无情绪趋势</div>' +
        '<div class="empty-sub">需要至少 2 个交易日的指标序列。</div></div>';
      return;
    }

    const line = trendLineSeries(rows);
    meta.textContent = '近 ' + rows.length + ' 日';
    note.textContent = '共 ' + rows.length + ' 个交易日' + (rows.length < 30 ? '（数据积累中，目标 30 日）' : '') +
      ' · 柱：涨停 / 跌停家数 · 线：最高连板' + (line ? ' / ' + line.name : '') + '；右轴为板数 / 百分比';

    if (window.echarts) {
      try {
        initTrendEchart(box, rows, line);
        return;
      } catch (err) {
        console.warn('[ashare] ECharts 初始化失败，降级为 SVG：', err);
      }
    }
    if (state.chart) {
      state.chart.dispose();
      state.chart = null;
    }
    box.innerHTML = trendFallbackSVG(rows, line);
  }

  function initTrendEchart(box, rows, line) {
    let chart = state.chart;
    if (!chart || (typeof chart.isDisposed === 'function' && chart.isDisposed())) {
      box.innerHTML = '';
      chart = window.echarts.init(box, null, { renderer: 'canvas' });
      state.chart = chart;
      observeChartResize(box);
    }

    const dates = rows.map(function (row) { return String(row.date || '').slice(5); });
    const ztCounts = rows.map(function (row) { return toNum(row.zt_count); });
    const dtCounts = rows.map(function (row) { return toNum(row.dt_count); });
    const maxBoards = rows.map(function (row) { return toNum(row.max_consecutive); });

    const series = [
      {
        name: '涨停',
        type: 'bar',
        data: ztCounts,
        barMaxWidth: 13,
        itemStyle: { color: '#f2495c', borderRadius: [2, 2, 0, 0] },
        emphasis: { itemStyle: { color: '#ff6b7d' } }
      },
      {
        name: '跌停',
        type: 'bar',
        data: dtCounts,
        barMaxWidth: 13,
        itemStyle: { color: '#2bb673', borderRadius: [2, 2, 0, 0] },
        emphasis: { itemStyle: { color: '#34d399' } }
      },
      {
        name: '最高连板',
        type: 'line',
        yAxisIndex: 1,
        data: maxBoards,
        smooth: 0.3,
        symbol: 'circle',
        symbolSize: 5,
        connectNulls: true,
        lineStyle: { width: 2, color: '#f5b042' },
        itemStyle: { color: '#f5b042' }
      }
    ];
    const yAxis = [
      {
        type: 'value',
        splitNumber: 3,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.055)', type: 'dashed' } },
        axisLabel: { color: '#6b7f95', fontSize: 9 }
      },
      {
        type: 'value',
        minInterval: 1,
        min: 0,
        max: function (value) { return Math.max(6, value.max); },
        splitNumber: 3,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { color: '#6b7f95', fontSize: 9, formatter: '{value}板' }
      }
    ];
    if (line) {
      yAxis.push(line.scale ? {
        type: 'value',
        scale: true,
        splitNumber: 2,
        offset: 34,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { color: '#6b7f95', fontSize: 9, formatter: '{value}%' }
      } : {
        type: 'value',
        min: 0,
        max: 100,
        splitNumber: 2,
        offset: 34,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { color: '#6b7f95', fontSize: 9, formatter: '{value}%' }
      });
      series.push({
        name: line.name,
        type: 'line',
        yAxisIndex: 2,
        data: line.data,
        smooth: 0.3,
        symbol: 'emptyCircle',
        symbolSize: 4,
        connectNulls: false,
        lineStyle: { width: 1.6, color: '#3b9cff', type: 'dashed' },
        itemStyle: { color: '#3b9cff' }
      });
    }

    chart.setOption({
      backgroundColor: 'transparent',
      animationDuration: 420,
      grid: { left: 34, right: line ? 82 : 44, top: 26, bottom: 20 },
      legend: {
        top: 1,
        right: 2,
        itemWidth: 9,
        itemHeight: 7,
        itemGap: 8,
        textStyle: { color: '#8fa3b8', fontSize: 9.5 },
        inactiveColor: '#475569',
        data: series.map(function (s) { return s.name; })
      },
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: 'rgba(10, 16, 24, 0.95)',
        borderColor: '#243244',
        borderWidth: 1,
        padding: [6, 9],
        textStyle: { color: '#e7eef8', fontSize: 11 },
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,0.035)' } },
        formatter: function (params) {
          if (!params || !params.length) return '';
          const row = rows[params[0].dataIndex] || {};
          const lines = ['<b>' + esc(row.date || '') + '</b>'];
          lines.push('涨停 <span style="color:#f2495c">' + fmtInt(row.zt_count) + '</span> · 跌停 <span style="color:#2bb673">' + fmtInt(row.dt_count) + '</span>');
          if (row.max_consecutive != null) lines.push('最高连板 ' + fmtInt(row.max_consecutive) + ' 板');
          if (line) {
            const value = line.data[params[0].dataIndex];
            lines.push(line.name + ' ' + (value == null ? '—' : value.toFixed(1) + '%'));
          }
          if (row.blown_rate != null) lines.push('炸板率 ' + fmtRateSmart(row.blown_rate));
          if (row.total_amount != null) lines.push('成交额 ' + fmtAmount(row.total_amount));
          if (row.index_pct != null) lines.push('指数 ' + fmtPct(row.index_pct));
          return lines.join('<br/>');
        }
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: '#223044' } },
        axisTick: { show: false },
        axisLabel: { color: '#6b7f95', fontSize: 9, interval: Math.max(0, Math.ceil(dates.length / 8) - 1) }
      },
      yAxis: yAxis,
      series: series
    }, true);

    chart.resize();
  }

  function observeChartResize(box) {
    if (state.chartObserver || typeof window.ResizeObserver !== 'function') return;
    state.chartObserver = new window.ResizeObserver(debounce(function () {
      if (state.chart) state.chart.resize();
    }, 120));
    state.chartObserver.observe(box);
  }

  /** ECharts 不可用时的 SVG 降级图：柱状（涨停/跌停）+ 折线（最高连板 / 晋级率或昨日涨停溢价） */
  function trendFallbackSVG(rows, line) {
    const W = 680;
    const H = 260;
    const padL = 34;
    const padR = line ? 66 : 42;
    const padT = 24;
    const padB = 24;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const n = rows.length;
    const step = iw / Math.max(1, n);
    const zt = rows.map(function (row) { return toNum(row.zt_count); });
    const dt = rows.map(function (row) { return toNum(row.dt_count); });
    const boards = rows.map(function (row) { return toNum(row.max_consecutive); });
    const maxCount = Math.max(1, Math.max.apply(null, zt.concat(dt).map(function (v) { return v || 0; })));
    const maxBoard = Math.max(1, Math.max.apply(null, boards.map(function (v) { return v || 0; })));

    function x(i) { return padL + step * (i + 0.5); }
    function yCount(v) { return padT + ih - (Math.max(0, v || 0) / maxCount) * ih; }
    function yBoard(v) { return padT + ih - (Math.max(0, v || 0) / maxBoard) * ih; }

    const parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" aria-label="情绪趋势（SVG 降级图）">');
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="transparent"/>');

    for (let g = 0; g <= 4; g += 1) {
      const y = padT + (ih * g) / 4;
      const val = Math.round(maxCount * (1 - g / 4));
      parts.push('<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3 3"/>');
      parts.push('<text x="' + (padL - 5) + '" y="' + (y + 3) + '" text-anchor="end" fill="#6b7f95" font-size="9">' + val + '</text>');
    }

    const barW = Math.max(2.5, Math.min(10, step * 0.26));
    rows.forEach(function (row, i) {
      if (zt[i] != null) {
        parts.push('<rect x="' + (x(i) - barW - 1) + '" y="' + yCount(zt[i]) + '" width="' + barW + '" height="' + Math.max(1, padT + ih - yCount(zt[i])) + '" rx="1.5" fill="#f2495c" fill-opacity="0.9"><title>' + esc(row.date) + ' 涨停 ' + fmtInt(zt[i]) + '</title></rect>');
      }
      if (dt[i] != null) {
        parts.push('<rect x="' + (x(i) + 1) + '" y="' + yCount(dt[i]) + '" width="' + barW + '" height="' + Math.max(1, padT + ih - yCount(dt[i])) + '" rx="1.5" fill="#2bb673" fill-opacity="0.9"><title>' + esc(row.date) + ' 跌停 ' + fmtInt(dt[i]) + '</title></rect>');
      }
    });

    const boardPoints = [];
    rows.forEach(function (row, i) {
      if (boards[i] != null) boardPoints.push(x(i) + ',' + yBoard(boards[i]));
    });
    if (boardPoints.length > 1) {
      parts.push('<polyline points="' + boardPoints.join(' ') + '" fill="none" stroke="#f5b042" stroke-width="2" stroke-linejoin="round"/>');
    }
    rows.forEach(function (row, i) {
      if (boards[i] != null) {
        parts.push('<circle cx="' + x(i) + '" cy="' + yBoard(boards[i]) + '" r="2.4" fill="#f5b042"/>');
      }
    });

    let lineName = null;
    if (line) {
      lineName = line.name;
      let yLine;
      if (line.scale) {
        const finite = line.data.filter(function (v) { return v != null; });
        const lo = Math.min(0, Math.min.apply(null, finite.concat([-1])));
        const hi = Math.max(0, Math.max.apply(null, finite.concat([1])));
        yLine = function (v) { return padT + ih - ((v - lo) / (hi - lo)) * ih; };
        const zeroY = yLine(0);
        parts.push('<line x1="' + padL + '" y1="' + zeroY + '" x2="' + (W - padR) + '" y2="' + zeroY + '" stroke="rgba(255,255,255,0.14)" stroke-dasharray="2 2"/>');
        parts.push('<text x="' + (W - padR + 5) + '" y="' + (zeroY + 3) + '" fill="#5f7288" font-size="8.5">0%</text>');
      } else {
        yLine = function (v) { return padT + ih - (Math.max(0, v || 0) / 100) * ih; };
      }
      const linePoints = [];
      rows.forEach(function (row, i) {
        if (line.data[i] != null) linePoints.push(x(i) + ',' + yLine(line.data[i]));
      });
      if (linePoints.length > 1) {
        parts.push('<polyline points="' + linePoints.join(' ') + '" fill="none" stroke="#3b9cff" stroke-width="1.5" stroke-dasharray="4 3"/>');
      }
    }

    const labelEvery = Math.max(1, Math.ceil(n / 8));
    rows.forEach(function (row, i) {
      if (i % labelEvery !== 0 && i !== n - 1) return;
      parts.push('<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" fill="#6b7f95" font-size="9">' + esc(String(row.date || '').slice(5)) + '</text>');
    });

    const legendY = 12;
    let legendX = W - padR - 190;
    const legend = [['#f2495c', '涨停'], ['#2bb673', '跌停'], ['#f5b042', '最高连板']];
    if (lineName) legend.push(['#3b9cff', lineName]);
    legend.forEach(function (item) {
      parts.push('<rect x="' + legendX + '" y="' + (legendY - 5) + '" width="8" height="7" rx="1.5" fill="' + item[0] + '"/>');
      parts.push('<text x="' + (legendX + 11) + '" y="' + (legendY + 2) + '" fill="#8fa3b8" font-size="9.5">' + item[1] + '</text>');
      legendX += item[1].length > 3 ? 72 : item[1].length > 2 ? 62 : 44;
    });

    parts.push('<text x="' + (W - 4) + '" y="' + (H - 8) + '" text-anchor="end" fill="#f5b042" font-size="8">ECharts 未加载 · SVG 降级视图</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  /* ============================================================
   * 11. 成交额梯队 + 成交额 Top50
   * ============================================================ */
  function renderTiers(tiers) {
    const list = Array.isArray(tiers) ? tiers.slice() : [];
    const body = $('tiers-body');
    $('tiers-meta').textContent = list.length + ' 档 · 只排序不过滤';
    if (!list.length) {
      body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无成交额分档</div>' +
        '<div class="empty-sub">全市场快照仍在生成中。</div></div>';
      return;
    }
    const counts = list.map(function (tier) { return toNum(tier.count) || 0; });
    const totalAmount = list.reduce(function (sum, tier) { return sum + (toNum(tier.amount) || 0); }, 0);
    const totalCount = counts.reduce(function (sum, c) { return sum + c; }, 0);
    const amountShares = list.map(function (tier) {
      return totalAmount > 0 ? ((toNum(tier.amount) || 0) / totalAmount) * 100 : 0;
    });
    const maxAmountShare = Math.max(0.0001, Math.max.apply(null, amountShares));

    let html = list.map(function (tier, index) {
      const count = toNum(tier.count) || 0;
      const amount = toNum(tier.amount);
      // 条形按「成交额占比」缩放（成交额梯队更关注资金分布，而非只数）
      const width = (amountShares[index] / maxAmountShare) * 100;
      const amountShare = totalAmount > 0 && amount != null ? amountShares[index] : null;
      return '<div class="tier-row">' +
        '<div class="tier-top"><span class="tier-label">' + esc(tier.label) + '</span>' +
        '<span class="tier-count"><b>' + fmtInt(count) + '</b> 只 · ' + (totalCount > 0 ? ((count / totalCount) * 100).toFixed(1) : '0.0') + '%</span></div>' +
        '<div class="tier-bar" title="' + esc(tier.label) + '：' + fmtInt(count) + ' 只，成交额 ' + fmtAmount(amount) + '，占两市 ' + (amountShare == null ? '—' : amountShare.toFixed(1) + '%') + '"><i style="--w:' + width.toFixed(1) + '%"></i></div>' +
        '<div class="tier-bottom"><span class="tier-amount">成交额 ' + fmtAmount(amount) + '</span>' +
        '<span class="tier-share">占两市 ' + (amountShare == null ? '—' : amountShare.toFixed(1) + '%') + '</span></div>' +
        '</div>';
    }).join('');

    html += '<div class="tier-sum">合计 <b>' + fmtInt(totalCount) + '</b> 只 · 成交额 <b>' + fmtAmount(totalAmount) + '</b></div>';
    body.innerHTML = html;
  }

  function renderRank(rank) {
    const rows = Array.isArray(rank) ? rank.slice() : [];
    const body = $('rank-body');
    const meta = $('rank-meta');
    if (!rows.length) {
      if (meta) meta.textContent = '前 0 名 · 排序参考';
      body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无成交额排名</div>' +
        '<div class="empty-sub">全市场快照仍在生成中。</div></div>';
      return;
    }
    const industryOf = function (row) { return row ? (row.industry || row.ths_industry || '') : ''; };
    const ratioOf = function (row) {
      if (!row) return null;
      if (row.lb != null) return toNum(row.lb);
      if (row.volume_ratio != null) return toNum(row.volume_ratio);
      if (row.vol_ratio != null) return toNum(row.vol_ratio);
      return null;
    };
    const hasIndustry = rows.some(function (row) { return !!industryOf(row); });
    const hasMainInflow = rows.some(function (row) { return row && row.main_inflow != null; });
    if (meta) {
      meta.textContent = '前 ' + rows.length + ' 名 · 排序参考' + (hasMainInflow ? '' : ' · 主力净流入数据源未提供（已隐藏）');
    }
    const table = '<div class="table-wrap"><table class="rank-table">' +
      '<thead><tr><th>#</th><th>名称</th>' + (hasIndustry ? '<th>行业</th>' : '') +
      '<th class="num">成交额</th><th class="num">涨跌</th><th class="num">换手</th><th class="num">量比</th>' +
      (hasMainInflow ? '<th class="num">主力净流入</th>' : '') + '</tr></thead>' +
      '<tbody>' + rows.map(function (row) {
        const ratio = ratioOf(row);
        return '<tr>' +
          '<td class="rank-no">' + esc(row.rank != null ? row.rank : '') + '</td>' +
          '<td class="rank-name" title="' + esc(row.name) + '">' + esc(row.name) + '<small>' + esc(row.code) + '</small></td>' +
          (hasIndustry ? '<td class="rank-industry" title="' + esc(industryOf(row)) + '">' + esc(industryOf(row) || '—') + '</td>' : '') +
          '<td class="num">' + fmtAmount(row.amount) + '</td>' +
          '<td class="num ' + pctClass(row.pct_chg) + '">' + fmtPct(row.pct_chg) + '</td>' +
          '<td class="num">' + fmtPctRaw(row.turnover) + '</td>' +
          '<td class="num">' + (ratio == null ? '—' : fmtNum(ratio, 2)) + '</td>' +
          (hasMainInflow ? '<td class="num ' + pctClass(row.main_inflow) + '">' + fmtSignedMoney(row.main_inflow) + '</td>' : '') +
          '</tr>';
      }).join('') + '</tbody></table></div>';
    body.innerHTML = table;
  }

  /* ============================================================
   * 12. 涨停明细：排序 / 筛选 / 搜索
   * ============================================================ */
  function renderDetailOptions() {
    const zt = (state.data && Array.isArray(state.data.zt_detail)) ? state.data.zt_detail : [];
    const sectorSelect = $('detail-sector');
    const boardSelect = $('detail-boards');

    const industries = Array.from(new Set(zt.map(function (row) { return row.ths_industry || row.industry; }).filter(Boolean)))
      .sort(function (a, b) { return String(a).localeCompare(String(b), 'zh-CN'); });
    sectorSelect.innerHTML = '<option value="">全部板块</option>' + industries.map(function (name) {
      return '<option value="' + esc(name) + '">' + esc(name) + '</option>';
    }).join('');
    if (state.sector && industries.indexOf(state.sector) >= 0) {
      sectorSelect.value = state.sector;
    } else {
      state.sector = '';
      sectorSelect.value = '';
    }

    const maxBoards = Math.max(1, Math.max.apply(null, zt.map(function (row) { return toNum(row.consecutive) || 1; })));
    const boardOptions = ['<option value="">全部连板</option>'];
    for (let b = 1; b <= maxBoards; b += 1) {
      boardOptions.push('<option value="' + b + '">' + (b === 1 ? '首板' : b + '板') + '</option>');
    }
    boardSelect.innerHTML = boardOptions.join('');
    if (state.boards && Number(state.boards) <= maxBoards) {
      boardSelect.value = state.boards;
    } else {
      state.boards = '';
      boardSelect.value = '';
    }
    const hasRisk = zt.some(function (row) { return row && row.risk; });
    const riskWrap = $('detail-risk-only-wrap');
    if (riskWrap) riskWrap.hidden = !hasRisk;
    if (!hasRisk) {
      state.riskOnly = false;
      const riskToggle = $('detail-risk-only');
      if (riskToggle) riskToggle.checked = false;
    }
    const hasCore = zt.some(function (row) { return row && row.core && isCoreTier(row.core.tier); });
    const coreWrap = $('detail-core-only-wrap');
    if (coreWrap) coreWrap.hidden = !hasCore;
    if (!hasCore) {
      state.detailCoreOnly = false;
      const coreToggle = $('detail-core-only');
      if (coreToggle) coreToggle.checked = false;
    }
  }

  function renderDetail() {
    const wrap = $('detail-body');
    const zt = (state.data && Array.isArray(state.data.zt_detail)) ? state.data.zt_detail : [];
    const query = state.search.trim().toLowerCase();

    const filtered = zt.filter(function (row) {
      if (state.sector && (row.ths_industry || row.industry) !== state.sector) return false;
      if (state.themeFilter) {
        if (state.themeFilter.codes && state.themeFilter.codes.size) {
          if (!state.themeFilter.codes.has(row.code)) return false;
        } else if (row.theme !== state.themeFilter.name) {
          return false;
        }
      }
      if (state.boards && String(row.consecutive) !== String(state.boards)) return false;
      if (state.riskOnly && !(row.risk && typeof row.risk === 'object')) return false;
      if (state.detailCoreOnly && !(row.core && isCoreTier(row.core.tier))) return false;
      if (query) {
        const haystack = [row.code, row.name, row.industry, row.ths_industry, row.theme,
          Array.isArray(row.ths_concepts) ? row.ths_concepts.join(' ') : '', row.reason, row.zt_stat].map(function (v) {
          return v == null ? '' : String(v).toLowerCase();
        }).join(' ');
        if (haystack.indexOf(query) < 0) return false;
      }
      return true;
    });

    const columns = detailColumns();
    const sorted = filtered.slice().sort(compareDetailRows);
    const headHTML = columns.map(function (col) {
      const sortedCol = state.sortKey === col.key;
      const arrow = sortedCol ? (state.sortDir === 'asc' ? '▲' : '▼') : '';
      const ariaSort = sortedCol ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none';
      return '<th class="sortable' + (sortedCol ? ' sorted' : '') + '" data-key="' + col.key + '" aria-sort="' + ariaSort + '">' +
        col.label + '<span class="sort-arrow">' + arrow + '</span></th>';
    }).join('');

    const bodyHTML = sorted.length
      ? sorted.map(function (row) {
        return '<tr>' + columns.map(function (col) {
          return '<td class="' + (col.cls || '') + '">' + col.render(row) + '</td>';
        }).join('') + '</tr>';
      }).join('')
      : '<tr class="empty-row"><td colspan="' + columns.length + '">无匹配数据，试试调整筛选条件或搜索关键词</td></tr>';

    const hasReasonCol = columns.some(function (col) { return col.key === 'reason'; });
    const tableClass = 'data-table detail-table' + (hasReasonCol ? ' with-reason' : '') + (state.moreFields ? '' : ' core-view');
    wrap.innerHTML = '<table class="' + tableClass + '"><thead><tr>' + headHTML + '</tr></thead><tbody>' + bodyHTML + '</tbody></table>';
    const riskCount = zt.filter(function (row) { return row && row.risk; }).length;
    const coreCount = ztCoreCount(zt);
    $('detail-meta').textContent = zt.length + ' 只 · 显示 ' + sorted.length +
      (riskCount ? ' · 风险 ' + riskCount + ' 只' : '') +
      (coreCount ? ' · 核心 ' + coreCount + ' 只（龙头/核心）' : '') +
      (state.moreFields ? ' · 全部字段' : ' · 核心字段');
    const filtering = !!(state.search || state.sector || state.boards || state.themeFilter || state.riskOnly || state.detailCoreOnly);
    const resetBtn = $('detail-reset');
    if (resetBtn) {
      resetBtn.classList.toggle('is-active', filtering);
      resetBtn.textContent = filtering ? '重置 / 全部（清除 ' + (state.search ? '搜索' : state.themeFilter ? '题材' : state.sector ? '行业' : state.boards ? '连板' : state.riskOnly ? '风险' : '核心') + '筛选）' : '重置 / 全部';
      resetBtn.title = filtering ? '当前处于筛选态，点击清除全部筛选并显示全部涨停' : '清除全部筛选并显示全部涨停';
    }
    const detailPanel = $('panel-detail');
    if (detailPanel) detailPanel.classList.toggle('is-filtering', filtering);
  }

  function compareDetailRows(a, b) {
    const column = detailColumns().find(function (col) { return col.key === state.sortKey; });
    const dir = state.sortDir === 'asc' ? 1 : -1;
    let va;
    let vb;
    if (state.sortKey === 'next_day') {
      va = a.next_day ? a.next_day.open_pct : null;
      vb = b.next_day ? b.next_day.open_pct : null;
    } else {
      va = a[state.sortKey];
      vb = b[state.sortKey];
    }
    const aNull = va == null || va === '';
    const bNull = vb == null || vb === '';
    if (aNull && bNull) return 0;
    if (aNull) return 1;
    if (bNull) return -1;
    const numeric = (column && column.type === 'num') || typeof va === 'number' || typeof vb === 'number';
    if (numeric) return (Number(va) - Number(vb)) * dir;
    return String(va).localeCompare(String(vb), 'zh-CN') * dir;
  }

  /* ============================================================
   * 13. 盘前竞价 / 信号后验统计（P1）
   * ============================================================ */
  function fmtShares(value) {
    const n = toNum(value);
    if (n == null) return '—';
    const abs = Math.abs(n);
    if (abs >= 1e8) return (n / 1e8).toFixed(2) + '亿股';
    if (abs >= 1e4) return (n / 1e4).toFixed(0) + '万股';
    return Math.round(n) + '股';
  }

  function setAuctionOpen(open) {
    state.auctionOpen = !!open;
    const block = $('auction-block');
    const btn = $('auction-toggle');
    const caret = $('auction-caret');
    if (block) block.classList.toggle('open', state.auctionOpen);
    if (btn) btn.setAttribute('aria-expanded', String(state.auctionOpen));
    if (caret) caret.textContent = state.auctionOpen ? '▴' : '▾';
    if (state.auctionOpen) {
      const list = $('auction-list');
      if (list) list.scrollTop = 0;
    }
  }

  function renderAuction() {
    if (!state.extrasLoaded) return;
    const a = state.auction;
    const badge = $('auction-badge');
    const chips = $('auction-chips');
    const summary = $('auction-summary');
    const list = $('auction-list');
    if (!a || !a.summary) {
      if (badge) { badge.textContent = '未生成'; badge.className = 'auction-badge warn'; badge.title = '当前没有盘前竞价快照'; }
      if (chips) chips.textContent = '';
      if (summary) summary.innerHTML = '';
      if (list) {
        list.innerHTML = '<div class="auction-empty">' +
          '<div class="empty-title">盘前竞价未生成</div>' +
          '<div class="empty-sub">交易日 9:15–9:25 运行 <span class="mono">scripts/auction_snapshot.py</span> 生成 <span class="mono">data/auction.json</span> 后显示。</div>' +
          '</div>';
      }
      setAuctionOpen(false);
      return;
    }
    const s = a.summary || {};
    const items = Array.isArray(a.items) ? a.items.slice() : [];
    const isNonAuction = a.phase && /non-auction|非竞价/i.test(String(a.phase));

    if (badge) {
      badge.textContent = isNonAuction ? '非竞价时段' : '竞价快照';
      badge.className = 'auction-badge ' + (isNonAuction ? 'warn' : 'ok');
      badge.title = a.phase || '盘前竞价快照';
    }
    if (chips) {
      chips.innerHTML = '<b>' + fmtInt(s.total != null ? s.total : items.length) + '</b> 候选 · 高 <b class="up">' + fmtInt(s.up_open) +
        '</b> 低 <b class="down">' + fmtInt(s.down_open) + '</b> · 一字 <b>' + fmtInt(s.yizi) + '</b>';
    }
    if (summary) {
      const stats = [
        { label: '候选数', value: fmtInt(s.total != null ? s.total : items.length) },
        { label: '高开', value: fmtInt(s.up_open), cls: 'up' },
        { label: '低开', value: fmtInt(s.down_open), cls: 'down' },
        { label: '一字', value: fmtInt(s.yizi) },
        { label: '昨涨停竞价红盘率', value: fmtRate(s.prev_zt_red_rate) },
        { label: '平均高开', value: fmtPctSmart(s.avg_open_pct), cls: pctClass(s.avg_open_pct) }
      ];
      let summaryHTML = stats.map(function (stat) {
        return '<span class="auc-stat"><i>' + esc(stat.label) + '</i><b class="' + (stat.cls || '') + '">' + esc(stat.value) + '</b></span>';
      }).join('');
      if (a.date) {
        const mismatch = state.data && state.data.date && a.date !== state.data.date;
        summaryHTML += '<span class="auc-snapshot' + (mismatch ? ' warn' : '') + '">快照 ' + esc(a.date) +
          (a.generated_at ? ' · ' + esc(fmtDateTime(a.generated_at)) : '') +
          (mismatch ? '（与当前交易日不一致，仅作参考）' : '') + '</span>';
      }
      summary.innerHTML = summaryHTML;
    }
    if (list) {
      const sorted = items.sort(function (x, y) {
        const bx = toNum(x && x.boards) || 0;
        const by = toNum(y && y.boards) || 0;
        if (by !== bx) return by - bx;
        return (toNum(y && y.open_pct) || 0) - (toNum(x && x.open_pct) || 0);
      });
      list.innerHTML = sorted.length
        ? sorted.map(auctionRowHTML).join('')
        : '<div class="empty-state"><div class="empty-title">无竞价候选</div><div class="empty-sub">今日盘前竞价未筛出候选。</div></div>';
    }
  }

  function auctionRowHTML(item) {
    if (!item || typeof item !== 'object') return '';
    const boards = toNum(item.boards) || 0;
    const openPct = toNum(item.open_pct);
    const tags = [];
    if (item.reason) tags.push('<span class="tag">' + esc(item.reason) + '</span>');
    if (item.is_yizi) tags.push('<span class="tag tag-space">一字</span>');
    if (item.is_limit_down) tags.push('<span class="tag tag-down">跌停开</span>');
    const line2 = [];
    line2.push('竞价量 ' + fmtShares(item.auction_volume));
    if (item.auction_amount != null) line2.push('额 ' + fmtAmount(item.auction_amount));
    if (item.turnover != null) line2.push('换手 ' + fmtPctRaw(item.turnover));
    const title = (item.name || '') + ' 昨收 ' + (item.pre_close != null ? item.pre_close : '—') +
      ' / 竞价 ' + (item.auction_price != null ? item.auction_price : '—') +
      ' / 涨停价 ' + (item.limit_up != null ? item.limit_up : '—');
    return '<div class="auc-row" title="' + esc(title) + '">' +
      '<div class="auc-line1">' +
      '<span class="auc-name">' + esc(item.name || '—') + '</span>' +
      '<span class="auc-code">' + esc(item.code || '') + '</span>' +
      (boards > 0 ? '<span class="auc-board">' + boards + '板</span>' : '') +
      tags.join('') +
      '<span class="auc-open ' + pctClass(openPct) + '">' + fmtPct(openPct) + '</span>' +
      '</div>' +
      '<div class="auc-line2">' + line2.map(function (part) { return '<span>' + esc(part) + '</span>'; }).join('') + '</div>' +
      '</div>';
  }

  function renderBacktest() {
    if (!state.extrasLoaded) return;
    const b = state.backtest;
    const meta = $('backtest-meta');
    const note = $('backtest-note');
    const cards = $('bt-cards');
    const stages = $('bt-stages');
    if (!b || !Array.isArray(b.by_boards) || !b.by_boards.length) {
      if (meta) meta.textContent = '后验统计未生成';
      if (note) { note.textContent = ''; note.title = ''; }
      if (cards) {
        cards.innerHTML = '<div class="backtest-empty"><div class="empty-title">后验统计未生成</div>' +
          '<div class="empty-sub">数据层产出 <span class="mono">data/backtest.json</span> 后自动展示涨停 / 连板后验收益与胜率。</div></div>';
      }
      if (stages) stages.innerHTML = '';
      return;
    }
    const s = b.summary || {};
    if (meta) {
      meta.innerHTML = '样本 <b>' + fmtInt(s.samples) + '</b> 组 · ' + fmtInt(s.dates) + ' 个交易日 · 次日胜率 <b>' + fmtRate(s.next_win_rate) +
        '</b> · 均涨 <b class="' + pctClass(s.next_avg_pct) + '">' + fmtPct(s.next_avg_pct) + '</b>';
    }
    if (note) {
      note.textContent = Array.isArray(b.window) && b.window.length >= 2 ? '窗口 ' + b.window[0] + ' ~ ' + b.window[1] : '';
      note.title = b.note || '次日收益 = 涨停次日收盘相对涨停日收盘；晋级率 = 次日仍在涨停池比例。';
    }
    if (cards) cards.innerHTML = b.by_boards.map(backtestCardHTML).join('');
    if (stages) {
      const rows = Array.isArray(b.by_stage)
        ? b.by_stage.slice().sort(function (x, y) { return (toNum(y.samples) || 0) - (toNum(x.samples) || 0); })
        : [];
      stages.innerHTML = rows.length
        ? '<span class="bt-stage-label">按情绪节点</span>' + rows.map(function (row) {
          const stageCode = String(row.stage || '');
          const label = STAGE_LABELS[stageCode] || stageCode || '—';
          return '<span class="bt-stage" title="次日均涨 ' + esc(fmtPct(row.next_avg_pct)) + ' · 胜率 ' + esc(fmtRate(row.next_win_rate)) + ' · 样本 ' + esc(fmtInt(row.samples)) + '">' +
            '<i class="dot ' + esc(stageCode) + '"></i>' + esc(label) +
            ' <b class="' + pctClass((toNum(row.next_win_rate) || 0) - 0.5) + '">' + esc(fmtRate(row.next_win_rate)) + '</b>' +
            '<small>n=' + esc(fmtInt(row.samples)) + '</small></span>';
        }).join('')
        : '';
    }
  }

  function backtestCardHTML(row) {
    const avg = toNum(row.next_avg_pct);
    const win = toNum(row.next_win_rate);
    const promote = toNum(row.promote_rate);
    const avg3 = toNum(row.next3_avg_pct);
    const win3 = toNum(row.next3_win_rate);
    const winCls = win == null ? '' : win >= 0.5 ? 'up' : 'down';
    const win3Cls = win3 == null ? '' : win3 >= 0.5 ? 'up' : 'down';
    return '<div class="bt-card">' +
      '<div class="bt-card-head"><span class="bt-group">' + esc(row.group || '—') + '</span><span class="bt-samples">n=' + fmtInt(row.samples) + '</span></div>' +
      '<div class="bt-headline"><span class="bt-avg ' + pctClass(avg) + '">' + fmtPct(avg) + '</span><small>次日均涨</small></div>' +
      '<div class="bt-metrics">' +
      '<span>胜率 <b class="' + winCls + '">' + fmtRate(win) + '</b></span>' +
      '<span>晋级 <b>' + fmtRate(promote) + '</b></span>' +
      '<span>3日 <b class="' + pctClass(avg3) + '">' + fmtPct(avg3) + '</b><i>/</i><b class="' + win3Cls + '">' + fmtRate(win3) + '</b></span>' +
      '</div></div>';
  }

  /* ============================================================
   * 14. 数据刷新 / 人气榜 / 财联社快讯（契约 v1.2）
   * ============================================================ */
  const HOT_TABS = [
    { key: 'day', label: '日榜', limit: 20 },
    { key: 'hour', label: '时榜', limit: 20 },
    { key: 'skyrocket', label: '飙升榜', limit: 10 }
  ];

  function fmtHot(value) {
    const n = toNum(value);
    if (n == null) return '—';
    const abs = Math.abs(n);
    if (abs >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (abs >= 1e4) return (n / 1e4).toFixed(1) + '万';
    if (abs < 100 && abs > 0 && abs !== Math.round(abs)) return n.toFixed(1);
    return String(Math.round(n));
  }

  function toast(type, message) {
    const wrap = $('toast-wrap');
    if (!wrap || typeof document.createElement !== 'function') return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('toast-out');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 260);
    }, 4600);
  }

  /* ---------- 数据刷新（POST /api/refresh + 状态轮询） ---------- */
  function applyStaticMode(reason) {
    state.staticMode = true;
    state.refreshApiOk = false;
    state.refreshStaticReason = reason || state.refreshStaticReason || '';
    state.refreshApiOk = false;
    document.body.classList.add('static-mode');
    const d = state.data || {};
    const dateShort = d.date ? String(d.date).slice(5) : '';
    const badge = $('source-badge');
    if (badge) {
      badge.textContent = '静态快照' + (dateShort ? ' ' + dateShort : '');
      badge.className = 'source-badge file static';
      badge.title = '静态分享站（无 /api 后台）：数据来自 data/latest.json，快照 ' + (d.date || '--') + '；刷新/回看已停用';
    }
    const btn = $('refresh-btn');
    if (btn) { btn.hidden = true; btn.disabled = true; btn.classList.add('is-static'); }
    const rail = $('rail-refresh');
    if (rail) { rail.hidden = true; rail.disabled = true; }
    const nav = $('date-nav');
    if (nav) nav.hidden = true;
  }

  function setRefreshUnavailable(reason) {
    // 静态分享站 / file://：隐藏刷新与回看，显示「静态快照 MM-DD」
    applyStaticMode(reason || '无 /api 后台');
  }

  async function reloadStaticData() {
    const btn = $('refresh-btn');
    if (btn) { btn.disabled = true; btn.textContent = '⟳ 加载中…'; }
    try {
      await loadDashboard('latest');
      toast('success', '已重新加载最新数据（静态站：绕过缓存拉取）');
    } catch (err) {
      toast('error', '重新加载失败：' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '⟳ 重新加载'; }
    }
  }

  function updateRefreshUI(status) {
    const st = status || {};
    const btn = $('refresh-btn');
    const stateEl = $('refresh-state');
    const progress = $('refresh-progress');
    const fill = $('refresh-progress-fill');
    const logToggle = $('refresh-log-toggle');
    const logEl = $('refresh-log');
    const pctRaw = toNum(st.progress);
    const pct = pctRaw == null ? null : Math.round(clamp(pctRaw <= 1 ? pctRaw * 100 : pctRaw, 0, 100));
    const elapsed = toNum(st.elapsed);
    const stepText = st.step_label || st.step || '更新中';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⟳ 更新中' + (pct == null ? '…' : '… ' + pct + '%');
    }
    if (stateEl) {
      stateEl.hidden = false;
      stateEl.textContent = stepText + (elapsed != null ? ' · ' + Math.round(elapsed) + 's' : '');
      stateEl.title = st.message || st.step_label || '';
    }
    if (progress) progress.hidden = false;
    if (fill && pct != null) fill.style.width = pct + '%';
    if (logToggle) {
      logToggle.hidden = !st.log_tail;
      if (st.log_tail) logToggle.textContent = state.refreshLogOpen ? '日志 ▴' : '日志 ▾';
    }
    if (logEl) {
      if (state.refreshLogOpen && st.log_tail) {
        logEl.hidden = false;
        logEl.textContent = st.log_tail;
      } else if (!state.refreshLogOpen) {
        logEl.hidden = true;
      }
    }
    state.refreshStatus = st;
  }

  function resetRefreshUI() {
    state.refreshRunning = false;
    state.refreshErrorCount = 0;
    if (state.refreshTimer) {
      clearTimeout(state.refreshTimer);
      state.refreshTimer = null;
    }
    const btn = $('refresh-btn');
    const stateEl = $('refresh-state');
    const progress = $('refresh-progress');
    const fill = $('refresh-progress-fill');
    const logToggle = $('refresh-log-toggle');
    const logEl = $('refresh-log');
    if (btn && state.refreshApiOk) {
      btn.disabled = false;
      btn.textContent = '⟳ 刷新数据';
    }
    if (stateEl) { stateEl.hidden = true; stateEl.textContent = ''; }
    if (progress) progress.hidden = true;
    if (fill) fill.style.width = '0%';
    if (logToggle) logToggle.hidden = true;
    if (logEl) { logEl.hidden = true; logEl.textContent = ''; }
    state.refreshLogOpen = false;
  }

  function beginRefreshPolling(initialStatus) {
    state.refreshRunning = true;
    state.refreshErrorCount = 0;
    if (initialStatus) updateRefreshUI(initialStatus);
    if (state.refreshTimer) clearTimeout(state.refreshTimer);
    state.refreshTimer = setTimeout(pollRefreshStatus, 1200);
  }

  async function pollRefreshStatus() {
    state.refreshTimer = null;
    if (!state.refreshRunning) return;
    let data = null;
    try {
      const resp = await fetch('/api/refresh/status', { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      data = await resp.json();
    } catch (err) {
      state.refreshErrorCount += 1;
      if (state.refreshErrorCount >= 5) {
        resetRefreshUI();
        toast('error', '刷新状态轮询失败：' + (err.message || err));
        return;
      }
      state.refreshTimer = setTimeout(pollRefreshStatus, 2000);
      return;
    }
    state.refreshErrorCount = 0;
    if (data && data.running) {
      updateRefreshUI(data);
      state.refreshTimer = setTimeout(pollRefreshStatus, 2000);
      return;
    }
    // 刷新结束
    const ok = !data || data.ok !== false;
    const elapsed = data ? toNum(data.elapsed) : null;
    const message = data && data.message ? data.message : '';
    resetRefreshUI();
    if (!ok) {
      toast('error', '刷新失败' + (message ? '：' + message : '') + (elapsed != null ? '（' + Math.round(elapsed) + 's）' : ''));
      return;
    }
    try {
      await loadDashboard(state.currentDate);
      try {
        await loadExtras();
      } catch (extraErr) {
        /* 扩展面板失败不影响主看板 */
      }
    } catch (err) {
      toast('error', '刷新完成，但重新加载数据失败：' + (err.message || err));
      return;
    }
    toast('success', '刷新完成' + (elapsed != null ? ' · 用时 ' + Math.round(elapsed) + 's' : ''));
  }

  async function startRefresh() {
    if (state.refreshRunning) return;
    if (!state.refreshApiOk) {
      toast('warn', '刷新接口不可用：请通过本地服务打开页面（./run.sh server.py --port 8788）');
      return;
    }
    const btn = $('refresh-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⟳ 提交中…';
    }
    try {
      const resp = await fetch('/api/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Refresh-Token': 'dashboard' }
      });
      let data = {};
      try {
        data = await resp.json();
      } catch (jsonErr) {
        data = {};
      }
      if (resp.status === 409) {
        toast('info', '已有刷新任务在运行，正在跟踪进度…');
        beginRefreshPolling(state.refreshStatus);
        return;
      }
      if (resp.status === 403) {
        resetRefreshUI();
        toast('error', '刷新令牌无效（需通过本地服务访问）');
        return;
      }
      if (!resp.ok) {
        resetRefreshUI();
        toast('error', '启动刷新失败：' + (data.message || ('HTTP ' + resp.status)));
        return;
      }
      toast('success', '已开始刷新数据…');
      beginRefreshPolling(null);
    } catch (err) {
      resetRefreshUI();
      toast('error', '刷新接口不可用：' + (err.message || err));
    }
  }

  async function initRefresh() {
    const btn = $('refresh-btn');
    if (!btn) return;
    if (typeof location !== 'undefined' && location.protocol === 'file:') {
      setRefreshUnavailable('需通过本地服务打开（./run.sh server.py --port 8788）');
      return;
    }
    try {
      const resp = await fetch('/api/refresh/status', { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      state.refreshApiOk = true;
      btn.classList.remove('is-unavailable');
      btn.disabled = false;
      btn.title = '抓取最新行情 / 涨停池 / 同花顺 / 财联社并重建看板（约 2~5 分钟）';
      if (data && data.running) {
        updateRefreshUI(data);
        beginRefreshPolling(data);
      }
    } catch (err) {
      setRefreshUnavailable('刷新接口不可用：需通过本地服务打开（./run.sh server.py --port 8788）');
    }
  }

  /* ---------- 人气榜 ---------- */
  function syncAuxVisibility() {
    const grid = $('grid-aux');
    const hot = $('panel-hotrank');
    const news = $('panel-news');
    if (!grid) return;
    const hotVisible = !!(hot && !hot.hidden);
    const newsVisible = !!(news && !news.hidden);
    grid.hidden = !(hotVisible || newsVisible);
    grid.classList.toggle('single', hotVisible !== newsVisible);
  }

  function hotRankList(key) {
    const hr = state.data && state.data.hot_rank;
    const tab = HOT_TABS.find(function (t) { return t.key === key; }) || HOT_TABS[0];
    const arr = hr && Array.isArray(hr[tab.key]) ? hr[tab.key] : [];
    return arr.slice(0, tab.limit);
  }

  function hotRowHTML(item, index, tabKey) {
    const code = item && item.code ? item.code : '';
    const name = item && item.name ? item.name : '—';
    const inDetail = !!(state.ztCodes && state.ztCodes.has(code));
    const hot = toNum(item && item.hot);
    const pct = toNum(item && item.pct);
    const reason = item && item.reason ? String(item.reason) : '';
    const shortReason = reason.length > 18 ? reason.slice(0, 18) + '…' : reason;
    const tags = (item && Array.isArray(item.tags) ? item.tags.slice(0, 3) : []).map(function (tag) {
      return '<span class="tag">' + esc(tag) + '</span>';
    }).join('');
    const reasonHTML = tabKey === 'skyrocket'
      ? (tags || esc(shortReason || '—'))
      : (esc(shortReason || '—') + (tags ? ' ' + tags : ''));
    const rank = item && item.rank != null ? fmtInt(item.rank) : String(index + 1);
    return '<button type="button" class="hot-row' + (inDetail ? ' in-detail' : '') + '" data-code="' + esc(code) + '" data-name="' + esc(name) + '"' +
      ' title="' + esc(name + ' ' + code + ' · ' + (inDetail ? '在今日涨停明细中，点击定位' : '不在今日涨停明细中')) + '">' +
      '<span class="hot-rank">' + rank + '</span>' +
      '<span class="hot-name">' + esc(name) + '<small>' + esc(code) + '</small></span>' +
      '<span class="hot-value">' + (hot == null ? '—' : fmtHot(hot)) + '</span>' +
      '<span class="hot-pct ' + pctClass(pct) + '">' + fmtPct(pct) + '</span>' +
      '<span class="hot-reason">' + reasonHTML + '</span>' +
      '</button>';
  }

  function renderHotRank() {
    if (!state.data) return;
    const hr = state.data.hot_rank;
    const panel = $('panel-hotrank');
    if (!panel) return;
    if (!hr || typeof hr !== 'object' || Array.isArray(hr)) {
      panel.hidden = true;
      syncAuxVisibility();
      return;
    }
    const hasAny = HOT_TABS.some(function (t) { return Array.isArray(hr[t.key]) && hr[t.key].length > 0; });
    if (!hasAny) {
      panel.hidden = true;
      syncAuxVisibility();
      return;
    }
    panel.hidden = false;
    syncAuxVisibility();
    const tabsEl = $('hotrank-tabs');
    if (tabsEl) {
      tabsEl.innerHTML = HOT_TABS.map(function (t) {
        const count = Array.isArray(hr[t.key]) ? Math.min(hr[t.key].length, t.limit) : 0;
        const active = state.hotTab === t.key;
        return '<button type="button" class="hotrank-tab' + (active ? ' active' : '') + '" role="tab" aria-selected="' + active + '" data-tab="' + t.key + '">' +
          t.label + '<span class="hotrank-tab-count">' + count + '</span></button>';
      }).join('');
      Array.prototype.forEach.call(tabsEl.querySelectorAll('.hotrank-tab'), function (btn) {
        btn.addEventListener('click', function () {
          if (state.hotTab === btn.dataset.tab) return;
          state.hotTab = btn.dataset.tab;
          renderHotRank();
        });
      });
    }
    const tab = HOT_TABS.find(function (t) { return t.key === state.hotTab; }) || HOT_TABS[0];
    const list = hotRankList(state.hotTab);
    const meta = $('hotrank-meta');
    if (meta) {
      meta.textContent = tab.label + ' · 前 ' + list.length + ' 名' + (hr.generated_at ? ' · ' + fmtDateTime(hr.generated_at) : '');
    }
    const body = $('hotrank-body');
    if (!body) return;
    if (!list.length) {
      body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无' + tab.label + '数据</div>' +
        '<div class="empty-sub">同花顺人气榜未生成，或该榜单为空。</div></div>';
      return;
    }
    body.innerHTML = list.map(function (item, index) { return hotRowHTML(item, index, tab.key); }).join('');
    Array.prototype.forEach.call(body.querySelectorAll('.hot-row'), function (row) {
      row.addEventListener('click', function () { selectHotStock(row.dataset.code, row.dataset.name); });
    });
  }

  function selectHotStock(code, name) {
    const zt = (state.data && Array.isArray(state.data.zt_detail)) ? state.data.zt_detail : [];
    const row = zt.find(function (r) { return r && r.code === code; });
    if (!row) {
      toast('warn', '「' + (name || code) + '」不在今日涨停明细中');
      return;
    }
    state.themeFilter = null;
    state.sector = '';
    state.boards = '';
    state.search = code || '';
    const search = $('detail-search');
    if (search) search.value = state.search;
    const sectorSelect = $('detail-sector');
    if (sectorSelect) sectorSelect.value = '';
    const boardsSelect = $('detail-boards');
    if (boardsSelect) boardsSelect.value = '';
    syncSectorHighlight();
    goToDetail();
    renderDetail();
    scrollDetailIntoView();
    toast('info', '已在涨停明细中定位「' + (row.name || name || code) + '」');
  }

  /* ---------- 财联社快讯 ---------- */
  function newsItemHTML(item) {
    const levelRaw = item.level != null ? String(item.level).toUpperCase() : 'C';
    const level = levelRaw === 'A' || levelRaw === 'B' ? levelRaw : 'C';
    const timeText = item.time ? String(item.time).slice(-5) : '';
    const subjects = (Array.isArray(item.subjects) ? item.subjects.slice(0, 4) : []).map(function (subject) {
      return '<button type="button" class="news-subject" data-subject="' + esc(subject) + '" title="点击在涨停明细中筛选「' + esc(subject) + '」">' + esc(subject) + '</button>';
    }).join('');
    const stocks = (Array.isArray(item.stocks) ? item.stocks.slice(0, 3) : []).map(function (stock) {
      const label = typeof stock === 'string' ? stock : (stock && (stock.name || stock.code)) || '';
      const code = typeof stock === 'object' && stock ? (stock.code || '') : '';
      return '<button type="button" class="news-stock" data-stock-code="' + esc(code) + '" data-stock-name="' + esc(label) + '" title="点击定位涨停明细">' + esc(label) + '</button>';
    }).join('');
    return '<div class="news-item">' +
      '<div class="news-item-head">' +
      '<span class="news-time">' + esc(timeText) + '</span>' +
      '<span class="news-level level-' + level.toLowerCase() + '">' + level + '</span>' +
      (subjects ? '<span class="news-subjects">' + subjects + '</span>' : '') +
      '</div>' +
      '<p class="news-brief" title="' + esc(item.brief || '') + '">' + esc(item.brief || '') + '</p>' +
      (stocks ? '<div class="news-stocks">关联：' + stocks + '</div>' : '') +
      '</div>';
  }

  function renderNews() {
    if (!state.data) return;
    const news = state.data.news;
    const panel = $('panel-news');
    if (!panel) return;
    if (!news || !Array.isArray(news.items)) {
      panel.hidden = true;
      syncAuxVisibility();
      return;
    }
    panel.hidden = false;
    syncAuxVisibility();
    const all = news.items.slice(0, 15);
    const list = state.newsAbOnly
      ? all.filter(function (n) { return n && (n.level === 'A' || n.level === 'B'); })
      : all;
    const meta = $('news-meta');
    if (meta) {
      meta.textContent = list.length + ' / ' + all.length + ' 条' + (news.generated_at ? ' · ' + fmtDateTime(news.generated_at) : '');
    }
    const body = $('news-body');
    const collapseBtn = $('news-collapse');
    if (body) {
      body.hidden = state.newsCollapsed;
      body.innerHTML = list.length
        ? list.map(newsItemHTML).join('')
        : '<div class="empty-state"><div class="empty-title">暂无 A/B 级快讯</div>' +
          '<div class="empty-sub">取消「只看 A/B」可查看全部快讯。</div></div>';
    }
    if (collapseBtn) {
      collapseBtn.hidden = false;
      collapseBtn.textContent = state.newsCollapsed ? '展开 ▾' : '收起 ▴';
      collapseBtn.setAttribute('aria-expanded', String(!state.newsCollapsed));
    }
  }

  /* ============================================================
   * 15. 多源校验角标 / 快讯快速筛选 / 同花顺归因（契约 v1.3）
   * ============================================================ */
  function signedInt(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return n > 0 ? '+' + Math.round(n) : String(Math.round(n));
  }

  function checksModel() {
    const dc = state.data && state.data.data_checks;
    if (!dc || typeof dc !== 'object' || Array.isArray(dc)) return null;
    const zt = dc.zt_pool && typeof dc.zt_pool === 'object' ? dc.zt_pool : null;
    const blown = dc.blown && typeof dc.blown === 'object' ? dc.blown : null;
    const ladderAll = Array.isArray(dc.ladder)
      ? dc.ladder.filter(function (row) { return row && toNum(row.height) != null; })
      : [];
    const ladder = ladderAll
      .filter(function (row) { return toNum(row.height) >= 2; })
      .sort(function (a, b) { return (toNum(b.height) || 0) - (toNum(a.height) || 0); });
    const diff = zt ? toNum(zt.diff) : null;
    const diffOk = diff == null || Math.abs(diff) <= 3;
    const blownOk = !blown || blown.source !== 'rebuild';
    const ladderOk = ladder.every(function (row) { return row.ok !== false; });
    return {
      date: dc.date || '',
      zt: zt,
      blown: blown,
      ladder: ladder,
      diffOk: diffOk,
      blownOk: blownOk,
      ladderOk: ladderOk,
      ok: diffOk && blownOk && ladderOk
    };
  }

  function renderChecks() {
    const badge = $('check-badge');
    const panel = $('check-panel');
    if (!badge || !panel) return;
    const model = checksModel();
    if (!model) {
      badge.hidden = true;
      panel.hidden = true;
      return;
    }
    badge.hidden = false;
    badge.classList.toggle('warn', !model.ok);
    badge.classList.toggle('ok', model.ok);
    badge.setAttribute('aria-expanded', String(state.checksOpen));
    const icon = $('check-badge-icon');
    const label = $('check-badge-text');
    if (icon) icon.textContent = model.ok ? '✓' : '⚠';
    if (label) label.textContent = model.ok ? '数据校验' : '数据校验异常';
    badge.title = (model.ok ? '多源数据校验通过' : '多源数据校验存在异常') + '（点击展开 / 收起明细）';
    panel.hidden = !state.checksOpen;
    panel.classList.toggle('warn', !model.ok);
    if (!state.checksOpen) return;

    const rows = [];
    const zt = model.zt;
    if (zt) {
      rows.push('<div class="check-row"><span class="check-k">涨停家数</span>' +
        '<span class="check-v">东财 ' + esc(fmtInt(zt.em)) + ' / 同花顺 ' + esc(fmtInt(zt.ths)) + ' / 差 ' + esc(signedInt(zt.diff)) + '</span>' +
        '<span class="check-tag ' + (model.diffOk ? 'ok' : 'warn') + '">' + (model.diffOk ? '在容差内' : '差异偏大') + '</span></div>');
      if (zt.note) rows.push('<div class="check-note">' + esc(zt.note) + '</div>');
    }
    const blown = model.blown;
    if (blown) {
      const sourceText = blown.source === 'ths' ? '同花顺真实池' : (blown.source === 'rebuild' ? '日K重建（回退）' : (blown.source || '—'));
      const values = ['来源 ' + sourceText];
      if (blown.count != null) values.push('数量 ' + fmtInt(blown.count) + ' 只');
      if (blown.rebuild != null) values.push('重建对照 ' + fmtInt(blown.rebuild) + ' 只');
      rows.push('<div class="check-row"><span class="check-k">炸板</span><span class="check-v">' + esc(values.join(' · ')) + '</span>' +
        '<span class="check-tag ' + (model.blownOk ? 'ok' : 'warn') + '">' + (model.blownOk ? '真实口径' : '回退重建') + '</span></div>');
    }
    if (model.ladder.length) {
      const items = model.ladder.map(function (row) {
        return '<span class="cl-item ' + (row.ok === false ? 'warn' : 'ok') + '" title="' + esc(fmtInt(row.height) + '板：我们 ' + fmtInt(row.ours) + ' / 同花顺 ' + fmtInt(row.ths)) + '">' +
          '<b>' + esc(fmtInt(row.height)) + '板</b> ' + esc(fmtInt(row.ours)) + '/' + esc(fmtInt(row.ths)) +
          (row.ok === false ? ' ⚠' : ' ✓') + '</span>';
      }).join('');
      rows.push('<div class="check-row"><span class="check-k">连板梯队</span><span class="check-v">逐档对比（我们 / 同花顺，height ≥ 2）</span></div>' +
        '<div class="check-ladder">' + items + '</div>');
    }
    panel.innerHTML = '<div class="check-panel-title">多源数据校验 · ' + esc(model.date || '—') +
      '<span class="check-status ' + (model.ok ? 'ok' : 'warn') + '">' + (model.ok ? '全部通过' : '存在异常') + '</span></div>' +
      rows.join('');
  }

  function toggleChecks() {
    state.checksOpen = !state.checksOpen;
    renderChecks();
  }

  function filterDetailByKeyword(term, label) {
    const keyword = String(term == null ? '' : term).trim();
    if (!keyword) return;
    const zt = (state.data && Array.isArray(state.data.zt_detail)) ? state.data.zt_detail : [];
    const lower = keyword.toLowerCase();
    const matches = zt.filter(function (row) {
      return [
        row.code, row.name, row.industry, row.ths_industry, row.theme,
        Array.isArray(row.ths_concepts) ? row.ths_concepts.join(' ') : '',
        row.reason, row.zt_stat
      ].map(function (value) { return value == null ? '' : String(value).toLowerCase(); }).join(' ').indexOf(lower) >= 0;
    }).length;
    state.themeFilter = null;
    state.sector = '';
    state.boards = '';
    state.search = keyword;
    const search = $('detail-search');
    if (search) search.value = keyword;
    const sectorSelect = $('detail-sector');
    if (sectorSelect) sectorSelect.value = '';
    const boardsSelect = $('detail-boards');
    if (boardsSelect) boardsSelect.value = '';
    syncSectorHighlight();
    goToDetail();
    renderDetail();
    scrollDetailIntoView();
    toast(matches > 0 ? 'info' : 'warn', matches > 0
      ? '已按' + (label || '题材') + '「' + keyword + '」筛选明细，命中 ' + matches + ' 行'
      : '涨停明细中未找到' + (label || '题材') + '「' + keyword + '」');
  }

  function filterDetailByStock(code, name) {
    const zt = (state.data && Array.isArray(state.data.zt_detail)) ? state.data.zt_detail : [];
    const match = zt.find(function (row) {
      if (!row) return false;
      if (code && row.code === code) return true;
      return !!(name && row.name === name);
    });
    if (!match) {
      toast('warn', '「' + (name || code) + '」不在今日涨停明细中');
      return;
    }
    filterDetailByKeyword(match.code, '个股');
  }

  function industrySourceInfo(sectors) {
    const list = Array.isArray(sectors) ? sectors : [];
    const thsCount = list.filter(function (sector) { return sector && sector.source === 'ths-industry'; }).length;
    const emCount = list.filter(function (sector) { return sector && sector.source === 'em'; }).length;
    if (thsCount > 0) return { label: '同花顺行业', cls: 'ths', title: '行业归因：同花顺行业（' + thsCount + '/' + list.length + ' 个板块）' };
    if (emCount > 0) return { label: '东财行业', cls: 'em', title: '行业归因：东财 hybk（回退口径）' };
    return { label: '东财行业', cls: 'em', title: '行业归因：旧口径（无 source 字段）' };
  }

  function themeSourceInfo(themes) {
    const list = Array.isArray(themes) ? themes : [];
    const isThs = function (source) { return typeof source === 'string' && source.indexOf('ths') === 0; };
    const thsCount = list.filter(function (theme) { return theme && isThs(theme.source); }).length;
    const tencentCount = list.filter(function (theme) { return theme && typeof theme.source === 'string' && theme.source.indexOf('tencent') === 0; }).length;
    if (thsCount > 0) return { label: '同花顺概念', cls: 'ths', title: '题材归因：同花顺概念 + 涨停板块统计（' + thsCount + '/' + list.length + ' 个题材）' };
    if (tencentCount > 0) return { label: '腾讯概念', cls: 'tencent', title: '题材归因：腾讯概念兜底' };
    return { label: '腾讯概念', cls: 'tencent', title: '题材归因：旧口径（无 source 字段）' };
  }

  function setSectorSourceBadge(info) {
    const el = $('sector-source');
    if (!el) return;
    if (!info) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.className = 'sector-source ' + (info.cls || '');
    el.textContent = info.label;
    el.title = info.title || info.label;
  }

  /* ============================================================
   * 19. 信息架构：Tab 路由 / 页面切换 / 折叠记忆（v1.4）
   * ============================================================ */
  const PAGES = ['overview', 'review', 'themes', 'events', 'signals', 'detail', 'stats', 'risk', 'help'];

  function uiPref(key, fallback) {
    try {
      const raw = window.localStorage ? window.localStorage.getItem('ashare.' + key) : null;
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function setUiPref(key, value) {
    try {
      if (window.localStorage) window.localStorage.setItem('ashare.' + key, JSON.stringify(value));
    } catch (err) {
      /* 忽略隐私模式等异常 */
    }
  }

  function closeTransientUi() {
    if (typeof v4CloseSignalDrawer === 'function') v4CloseSignalDrawer();
    if (typeof v4ToggleDrawer === 'function') v4ToggleDrawer(false);
    if (typeof globalSearchClose === 'function') globalSearchClose();
    const si = $('global-search-input');
    if (si) si.value = '';
    state.searchQuery = '';
    if (state.checksOpen) {
      state.checksOpen = false;
      if (typeof renderChecks === 'function') renderChecks();
    }
  }

  // 一次性筛选：从总览/搜索/题材榜跳转带来的筛选，切回常规导航自动清理
  function clearJumpFilters() {
    const had = !!(state.search || state.themeFilter || state.ratingFilter || state.sector || state.boards || state.riskOnly || state.detailCoreOnly);
    state.search = '';
    state.themeFilter = null;
    state.ratingFilter = null;
    state.sector = '';
    state.boards = '';
    state.riskOnly = false;
    state.detailCoreOnly = false;
    const si = $('detail-search');
    if (si) si.value = '';
    const ds = $('detail-sector');
    if (ds) ds.value = '';
    const db = $('detail-boards');
    if (db) db.value = '';
    const ro = $('detail-risk-only');
    if (ro) ro.checked = false;
    const co = $('detail-core-only');
    if (co) co.checked = false;
    return had;
  }

  function hashPage() {
    const raw = String((typeof location !== 'undefined' && location.hash) || '').replace(/^#\/?/, '');
    return PAGES.indexOf(raw) >= 0 ? raw : 'overview';
  }

  function activatePage(page, opts) {
    const target = PAGES.indexOf(page) >= 0 ? page : 'overview';
    // 路由切换：关闭所有抽屉 / 弹窗 / 搜索下拉；非跳转型筛选则一次性清理
    closeTransientUi();
    if (!(opts && opts.keepFilter)) clearJumpFilters();
    state.activePage = target;
    Array.prototype.forEach.call(document.querySelectorAll('.page'), function (el) {
      el.classList.toggle('active', el.dataset.page === target);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.page-tab'), function (tab) {
      const active = tab.dataset.page === target;
      tab.classList.toggle('active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    document.body.dataset.page = target;
    if (typeof v4SyncNav === 'function') v4SyncNav(target);
    if (typeof v4ToggleDrawer === 'function') v4ToggleDrawer(false);
    if (typeof v4AfterRender === 'function') setTimeout(v4AfterRender, 0);
    if (typeof location !== 'undefined') {
      const rawHash = String(location.hash || '').replace(/^#\/?/, '');
      if (hashPage() !== target || (rawHash && rawHash !== target && PAGES.indexOf(rawHash) < 0)) {
        location.hash = '#/' + target;
      }
    }
    if (target === 'stats') {
      if (!state.trendRendered) {
        safe('情绪趋势', function () { renderTrend((state.data && state.data.sentiment) || {}); });
        state.trendRendered = true;
      } else if (state.chart) {
        try { state.chart.resize(); } catch (err) { /* ignore */ }
      }
    }
    // 清理/保留筛选后，确保目标页 DOM 与状态一致（避免返回时残留旧筛选行）
    if (state.data) {
      if (target === 'detail') safe('明细筛选刷新', function () { renderDetail(); });
      if (target === 'themes') safe('题材榜刷新', function () { renderThemeRating(); });
    }
    if (target === 'themes' && typeof initThemeTempChart === 'function') setTimeout(initThemeTempChart, 80);
    if (target === 'review' && typeof initReviewTrendsChart === 'function') setTimeout(initReviewTrendsChart, 80);
    if (target === 'overview' && typeof initOverviewTrendsCharts === 'function') setTimeout(initOverviewTrendsCharts, 80);
    if (!opts || !opts.noScroll) window.scrollTo(0, 0);
  }

  function goToDetail() {
    activatePage('detail', { noScroll: true, keepFilter: true });
  }

  /* ---------- 总览：主线题材 / 升温分支 ---------- */
  function themePulseItem(theme) {
    return {
      name: theme.name,
      family: theme.family || '',
      strength: toNum(theme.strength),
      delta: toNum(theme.delta),
      zt_count: theme.zt_count,
      high: theme.high,
      days: theme.days
    };
  }

  function deriveThemePulse() {
    const data = state.data || {};
    if (data.theme_pulse && typeof data.theme_pulse === 'object' && data.theme_pulse.strongest) {
      return data.theme_pulse;
    }
    const themes = Array.isArray(data.themes) ? data.themes.slice() : [];
    if (!themes.length) return null;
    const sorted = themes.sort(function (a, b) {
      const sa = toNum(a.strength);
      const sb = toNum(b.strength);
      if (sa != null || sb != null) return (sb == null ? -999 : sb) - (sa == null ? -999 : sa);
      return (toNum(b.zt_count) || 0) - (toNum(a.zt_count) || 0);
    });
    const warming = sorted.slice(1).filter(function (theme) {
      const delta = toNum(theme.delta);
      return delta != null && delta > 0;
    }).slice(0, 3).map(themePulseItem);
    return { strongest: themePulseItem(sorted[0]), warming: warming };
  }

  function pulseDeltaHTML(delta) {
    if (delta == null) return '<span class="pulse-delta flat">环比 —</span>';
    if (delta > 0) return '<span class="pulse-delta up">▲ +' + delta.toFixed(1) + ' 环比</span>';
    if (delta < 0) return '<span class="pulse-delta down">▼ ' + delta.toFixed(1) + ' 环比</span>';
    return '<span class="pulse-delta flat">环比 0.0</span>';
  }

  function renderThemePulse() {
    const body = $('theme-pulse-body');
    const meta = $('theme-pulse-meta');
    if (!body) return;
    const pulse = deriveThemePulse() || {};
    const strongest = pulse.strongest || null;
    const ml = v4Mainline();
    if (ml.name === '--') {
      if (meta) meta.textContent = '数据生成中';
      body.innerHTML = '<div class="empty-state"><div class="empty-title">主线数据生成中</div>' +
        '<div class="empty-sub">mainline / theme_pulse 字段就绪后自动展示主线题材（涨停家数口径）与升温分支。</div></div>';
      return;
    }
    // 主线与 theme_pulse.strongest 同名时，用其补全强度/环比/连板/活跃/龙头；不同名则不显示强度
    const same = !!(strongest && strongest.name === ml.name);
    const detail = same ? strongest : {};
    const strength = toNum(detail.strength);
    const delta = toNum(detail.delta);
    const ztCount = ml.count != null ? ml.count : toNum(detail.zt_count);
    const high = ml.high || detail.high || '';
    const family = ml.family || detail.family || '';
    const leader = (ml.leader && (ml.leader.name || ml.leader.code)) ? ml.leader : (detail.leader || {});
    const boardHigh = (ml.boardHigh && (ml.boardHigh.name || ml.boardHigh.code)) ? ml.boardHigh : null;
    const leaderBits = [];
    if (leader && leader.name) {
      const leaderLabel = ml.leaderBasis === 'board_high' ? '最高板' : (ml.source === 'mainline' ? '主题材龙头' : '龙头');
      leaderBits.push(leaderLabel + ' ' + leader.name +
        (leader.code ? ' · ' + esc(leader.code) : '') +
        (toNum(leader.consecutive) != null ? ' ' + fmtInt(leader.consecutive) + '板' : ''));
    }
    if (boardHigh && boardHigh.name && (!leader || boardHigh.name !== leader.name || boardHigh.code !== leader.code)) {
      leaderBits.push('最高板 ' + boardHigh.name +
        (boardHigh.code ? ' · ' + esc(boardHigh.code) : '') +
        (toNum(boardHigh.consecutive) != null ? ' ' + fmtInt(boardHigh.consecutive) + '板' : ''));
    }
    const stats = [];
    if (detail.continuous_plate_num != null) stats.push('<span>连板 <b>' + fmtInt(detail.continuous_plate_num) + '</b></span>');
    if (high) stats.push('<span>最高 <b>' + esc(high) + '</b></span>');
    if (detail.days != null) stats.push('<span>活跃 <b>' + fmtInt(detail.days) + '</b> 天</span>');
    const warming = Array.isArray(pulse.warming) ? pulse.warming.slice(0, 3) : [];
    const sideBits = [];
    if (strength != null) sideBits.push('强度 ' + (strength < 0 ? '▼ ' : '▲ +') + strength.toFixed(1));
    if (delta != null) sideBits.push('环比 ' + (delta > 0 ? '+' : '') + delta.toFixed(1));
    const basisLine = ml.source === 'strength'
      ? '<div class="pulse-basis-line"><span class="pulse-basis is-fallback" title="mainline 缺失，已回退 theme_pulse.strongest（强度口径）">强度口径</span><span class="pulse-basis-note">回退 theme_pulse.strongest</span></div>'
      : '';
    const strongTitle = (ml.def || '主线=单板块涨停家数（同花顺涨停板块统计 rank=1）') +
      (ml.source === 'strength' ? '；mainline 缺失，回退 theme_pulse.strongest（强度口径）' : '') +
      (ml.leaderBasis ? '；leader_basis=' + ml.leaderBasis : '');
    body.innerHTML =
      '<div class="pulse-strong" title="' + esc(strongTitle) + '">' +
        '<div class="pulse-strong-top">' +
          '<span class="pulse-name">' + esc(ml.name) + '</span>' +
          (family ? '<span class="pulse-family">' + esc(family) + '</span>' : '') +
          (ztCount != null ? '<span class="pulse-main" title="' + esc(strongTitle) + '"><em>涨停</em><b>' + fmtInt(ztCount) + '</b><small>家</small></span>' : '') +
          (sideBits.length ? '<span class="pulse-side" title="题材强度分 / 环比（theme_pulse，仅作参考；主线口径为涨停家数）">' + esc(sideBits.join(' · ')) + '</span>' : '') +
        '</div>' +
        basisLine +
        '<div class="pulse-stats">' + stats.join('') + '</div>' +
        leaderBits.map(function (line) { return '<div class="pulse-leader">' + esc(line) + '</div>'; }).join('') +
      '</div>' +
      (warming.length
        ? '<div class="warming-row">' + warming.map(function (theme) {
          const wdelta = toNum(theme.delta);
          return '<div class="warming-card" title="' + esc((theme.family || '') + ' · 升温分支 · 强度 ' +
            (theme.strength == null ? '—' : theme.strength.toFixed(1)) + ' · 涨停 ' + fmtInt(theme.zt_count)) + '">' +
            '<div class="wc-name">' + esc(theme.name || '—') + '</div>' +
            '<div class="wc-meta">' + (theme.family ? '<span>' + esc(theme.family) + '</span>' : '') +
            (wdelta != null ? '<span class="wc-delta">▲ +' + wdelta.toFixed(1) + '</span>' : '') +
            '<span>涨停 ' + fmtInt(theme.zt_count) + '</span>' +
            (theme.high ? '<span>' + esc(theme.high) + '</span>' : '') +
            '</div></div>';
        }).join('') + '</div>'
        : '<div class="warming-empty">暂无升温分支（v1.4 字段待生成时自动展示）</div>');
    if (meta) {
      meta.textContent = [
        ml.source === 'strength' ? '强度口径 · 回退' : '',
        warming.length ? '升温分支 ' + warming.length + ' 个' : ''
      ].filter(Boolean).join(' · ') || '--';
      meta.title = strongTitle;
    }
  }

  /* ---------- 总览：Top3 信号预览 ---------- */
  function renderSignalPreview() {
    const body = $('signal-preview-body');
    const meta = $('signal-preview-meta');
    if (!body) return;
    const signals = (state.data && state.data.signals) || {};
    const labels = { breakout: '突破', second_wave: '二波', dip: '低吸', resonance: '共振' };
    const items = [];
    ['breakout', 'second_wave', 'dip', 'resonance'].forEach(function (key) {
      (Array.isArray(signals[key]) ? signals[key] : []).forEach(function (item) {
        if (item) items.push({ cat: key, item: item });
      });
    });
    if (!items.length) {
      if (meta) meta.textContent = '暂无信号';
      body.innerHTML = '<div class="empty-state"><div class="empty-title">信号计算中</div>' +
        '<div class="empty-sub">盘后扫描完成后展示 Top3 候选；全部信号见「信号」Tab。</div></div>';
      return;
    }
    items.sort(function (a, b) { return (toNum(b.item.score) || 0) - (toNum(a.item.score) || 0); });
    const top = items.slice(0, 3);
    body.innerHTML = top.map(function (entry) {
      const item = entry.item;
      const score = toNum(item.score);
      const gates = Array.isArray(item.gates) ? item.gates : [];
      const dots = gates.slice(0, 5).map(function (gate) {
        const status = STATUSES.indexOf(gate.status) >= 0 ? gate.status : 'gray';
        return '<span class="sp-dot ' + status + '" title="' + esc((gate.label || '闸') + '：' + (gate.text || '')) + '"></span>';
      }).join('');
      const detailText = signalDetailParts(item.detail).slice(0, 2).join(' · ') || (item.text || '');
      return '<div class="sig-preview-row" data-cat="' + entry.cat + '" title="点击查看「' + esc(labels[entry.cat]) + '」全部信号">' +
        '<span class="sp-kind">' + esc(labels[entry.cat]) + '</span>' +
        '<span class="sp-score ' + (score != null && score >= 60 ? 'up' : '') + '">' + (score == null ? '—' : Math.round(score)) + '</span>' +
        '<span class="sp-name">' + esc(item.name || '—') + '<span class="sp-code">' + esc(item.code || '') + '</span></span>' +
        '<span class="sp-gates">' + dots + '</span>' +
        '<span class="sp-detail">' + esc(detailText || '—') + '</span>' +
        '</div>';
    }).join('');
    Array.prototype.forEach.call(body.querySelectorAll('.sig-preview-row'), function (row) {
      row.addEventListener('click', function () {
        state.signalTab = row.dataset.cat;
        state.signalTabTouched = true;
        activatePage('signals', { noScroll: true });
        renderSignalTabs(state.data ? state.data.signals : {});
        renderSignalBody();
      });
    });
    if (meta) meta.textContent = 'Top3 / 共 ' + items.length + ' 条';
  }

  /* ---------- 题材：评分榜（题材 / 行业） ---------- */
  function ratingKind() {
    return state.ratingKind === 'industry' ? 'industry' : 'theme';
  }

  function renderThemeRating() {
    const body = $('theme-rating-body');
    const meta = $('theme-rating-meta');
    const tabs = $('theme-rating-tabs');
    if (!body) return;
    if (tabs) {
      Array.prototype.forEach.call(tabs.querySelectorAll('.rating-tab'), function (btn) {
        const active = btn.dataset.kind === ratingKind();
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
    }
    const data = state.data || {};
    if (ratingKind() === 'industry') {
      const list = (Array.isArray(data.sectors) ? data.sectors.slice() : []).sort(function (a, b) {
        return (toNum(b.zt_count) || 0) - (toNum(a.zt_count) || 0);
      });
      if (meta) meta.textContent = list.length + ' 个行业 · 同花顺行业优先 · 点击筛明细';
      if (!list.length) {
        body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无行业数据</div>' +
          '<div class="empty-sub">sectors 字段为空或数据生成中。</div></div>';
        return;
      }
      const rows = list.map(function (sector, index) {
        const leader = sector.leader || {};
        const ladder = Array.isArray(sector.ladder) ? sector.ladder : [];
        const maxBoards = Math.max(toNum(sector.max_boards) || 0, ladder.length, 1);
        const sourceText = sector.source === 'ths-industry' ? 'THS行业' : '东财';
        return '<tr data-kind="industry" data-name="' + esc(sector.name) + '" title="点击按行业「' + esc(sector.name) + '」筛选涨停明细">' +
          '<td class="r-rank">' + (index + 1) + '</td>' +
          '<td class="r-name">' + esc(sector.name) + '<span class="ths-mark">' + sourceText + '</span></td>' +
          '<td class="num">' + fmtInt(sector.zt_count) + '</td>' +
          '<td class="num">' + fmtInt(maxBoards) + '板</td>' +
          '<td class="num">' + fmtInt(sector.ladder_complete) + '/' + maxBoards + '</td>' +
          '<td class="num ' + pctClass(sector.pct_chg) + '">' + fmtPct(sector.pct_chg) + '</td>' +
          '<td class="r-family">龙头 ' + esc(leader.name || '—') + (leader.consecutive != null ? ' ' + leader.consecutive + '板' : '') + '</td>' +
          '</tr>';
      }).join('');
      body.innerHTML = '<table class="rating-table"><thead><tr><th>#</th><th>行业</th><th class="num">涨停</th><th class="num">最高板</th><th class="num">完整度</th><th class="num">涨幅</th><th>龙头</th></tr></thead><tbody>' + rows + '</tbody></table>';
    } else {
      const allThemes = (Array.isArray(data.themes) ? data.themes.slice() : []).sort(function (a, b) {
        const sa = toNum(a.strength);
        const sb = toNum(b.strength);
        if (sa != null || sb != null) return (sb == null ? -999 : sb) - (sa == null ? -999 : sa);
        const ra = toNum(a.rank);
        const rb = toNum(b.rank);
        if (ra != null && rb != null && ra !== rb) return ra - rb;
        return (toNum(b.zt_count) || 0) - (toNum(a.zt_count) || 0);
      });
      const list = state.ratingFilter
        ? allThemes.filter(function (theme) { return themeMatchesFilter(theme, state.ratingFilter); })
        : allThemes;
      if (meta) meta.textContent = list.length + ' 个题材 · 按强度排序 · 点击筛明细' + (state.ratingFilter ? ' · 聚焦「' + state.ratingFilter + '」' : '');
      updateRatingClearChip();
      if (!list.length) {
        body.innerHTML = '<div class="empty-state"><div class="empty-title">' + (state.ratingFilter ? '未找到匹配题材' : '暂无题材数据') + '</div>' +
          '<div class="empty-sub">' + (state.ratingFilter ? '当前聚焦「' + esc(state.ratingFilter) + '」，可点击标题旁 ✕ 清除筛选。' : 'themes 字段为空或数据生成中。') + '</div></div>';
        return;
      }
      const rows = list.map(function (theme, index) {
        const strength = toNum(theme.strength);
        const delta = toNum(theme.delta);
        const barWidth = strength == null ? 0 : Math.min(100, Math.abs(strength));
        const barClass = strength != null && strength < 0 ? 'neg' : '';
        const sourceText = typeof theme.source === 'string' && theme.source.indexOf('ths') === 0 ? 'THS' : '';
        const deltaHTML = delta == null ? '—'
          : (delta > 0 ? '▲ +' + delta.toFixed(1) : delta < 0 ? '▼ ' + Math.abs(delta).toFixed(1) : '0.0');
        return '<tr data-kind="theme" data-name="' + esc(theme.name) + '" title="点击按题材「' + esc(theme.name) + '」筛选涨停明细">' +
          '<td class="r-rank">' + (toNum(theme.rank) != null ? fmtInt(theme.rank) : index + 1) + '</td>' +
          '<td class="r-name">' + esc(theme.name) + (sourceText ? '<span class="ths-mark">' + sourceText + '</span>' : '') + '</td>' +
          '<td><div class="strength-cell"><span class="strength-bar"><i class="' + barClass + '" style="width:' + barWidth.toFixed(1) + '%"></i></span>' +
          '<span class="strength-num ' + (strength != null && strength < 0 ? 'down' : 'up') + '">' + (strength == null ? '—' : strength.toFixed(1)) + '</span></div></td>' +
          '<td class="num ' + (delta == null ? '' : delta > 0 ? 'up' : delta < 0 ? 'down' : '') + '">' + deltaHTML + '</td>' +
          '<td class="r-family" title="' + esc(theme.family || '') + '">' + esc(theme.family || '—') + '</td>' +
          '<td class="num">' + fmtInt(theme.limit_up_num != null ? theme.limit_up_num : theme.zt_count) + '</td>' +
          '<td class="num">' + fmtInt(theme.continuous_plate_num) + '</td>' +
          '<td class="num">' + esc(theme.high || '—') + '</td>' +
          '<td class="num">' + fmtInt(theme.days) + '天</td>' +
          '</tr>';
      }).join('');
      body.innerHTML = '<table class="rating-table"><thead><tr><th>#</th><th>题材</th><th>强度</th><th class="num">环比</th><th>族</th><th class="num">涨停</th><th class="num">连板</th><th class="num">最高板</th><th class="num">活跃</th></tr></thead><tbody>' + rows + '</tbody></table>';
    }
    Array.prototype.forEach.call(body.querySelectorAll('tbody tr'), function (row) {
      row.addEventListener('click', function () {
        if (row.dataset.kind === 'industry') selectIndustryRow(row.dataset.name);
        else selectThemeRow(row.dataset.name);
      });
    });
  }

  function updateRatingClearChip() {
    const head = document.querySelector('#panel-theme-rating .panel-head');
    if (!head) return;
    const existing = head.querySelector('.rating-clear');
    if (existing) existing.remove();
    if (!state.ratingFilter) return;
    const tabs = $('theme-rating-tabs');
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'rating-clear';
    chip.title = '重置 / 全部：清除题材聚焦并显示全部题材';
    chip.textContent = '重置 / 全部（聚焦：' + state.ratingFilter + ' ✕）';
    chip.addEventListener('click', function () {
      state.ratingFilter = null;
      renderThemeRating();
    });
    if (tabs && tabs.parentNode) tabs.parentNode.insertBefore(chip, tabs.nextSibling);
    else head.appendChild(chip);
  }

  function selectThemeRow(name) {
    const data = state.data || {};
    const themes = Array.isArray(data.themes) ? data.themes : [];
    const theme = themes.find(function (item) { return item && item.name === name; });
    const codes = new Set();
    (theme && Array.isArray(theme.stocks) ? theme.stocks : []).forEach(function (stock) {
      if (stock && stock.code) codes.add(stock.code);
    });
    state.themeFilter = { name: name, codes: codes };
    state.sector = '';
    state.search = '';
    const search = $('detail-search');
    if (search) search.value = '';
    const sectorSelect = $('detail-sector');
    if (sectorSelect) sectorSelect.value = '';
    goToDetail();
    renderDetail();
    scrollDetailIntoView();
    toast('info', '已按题材「' + name + '」筛选涨停明细' + (codes.size ? '（' + codes.size + ' 只）' : ''));
  }

  function selectIndustryRow(name) {
    state.sector = name;
    state.themeFilter = null;
    state.search = '';
    const search = $('detail-search');
    if (search) search.value = '';
    const sectorSelect = $('detail-sector');
    if (sectorSelect) sectorSelect.value = name;
    goToDetail();
    renderDetail();
    scrollDetailIntoView();
    toast('info', '已按行业「' + name + '」筛选涨停明细');
  }

  /* ---------- 题材：题材族 → 分支 ---------- */
  function renderFamilies() {
    const body = $('families-body');
    const meta = $('families-meta');
    if (!body) return;
    const data = state.data || {};
    const families = Array.isArray(data.families) ? data.families : null;
    if (!families || !families.length) {
      if (meta) meta.textContent = '数据生成中';
      body.innerHTML = '<div class="empty-state"><div class="empty-title">题材族待生成</div>' +
        '<div class="empty-sub">families 字段就绪后展示「大主题 → 细分分支」结构。</div></div>';
      return;
    }
    if (meta) meta.textContent = families.length + ' 个题材族 · 按族强度排序';
    body.innerHTML = families.map(function (family) {
      const themes = Array.isArray(family.themes) ? family.themes : [];
      const branches = themes.map(function (theme) {
        const strength = toNum(theme.strength);
        const delta = toNum(theme.delta);
        return '<div class="branch-row" title="' + esc(theme.name + ' · 强度 ' + (strength == null ? '—' : strength.toFixed(1)) + ' · 涨停 ' + fmtInt(theme.zt_count)) + '">' +
          '<span class="branch-name">' + esc(theme.name || '—') + '</span>' +
          '<span class="branch-bar"><i style="width:' + (strength == null ? 0 : Math.min(100, Math.abs(strength))).toFixed(1) + '%"></i></span>' +
          '<span class="branch-meta">涨停 ' + fmtInt(theme.zt_count) +
          (strength == null ? '' : ' · ' + strength.toFixed(1)) +
          (delta == null ? '' : ' · ' + (delta > 0 ? '▲' : '▼') + Math.abs(delta).toFixed(1)) + '</span>' +
          '</div>';
      }).join('');
      const strength = toNum(family.strength);
      const delta = toNum(family.delta);
      return '<div class="family-card">' +
        '<div class="family-head">' +
        '<span class="family-name">' + esc(family.name || '—') + '</span>' +
        (family.leader_theme ? '<span class="family-lead" title="该族领涨分支">领涨 ' + esc(family.leader_theme) + '</span>' : '') +
        (family.warming_branch ? '<span class="family-warm">升温 ' + esc(family.warming_branch) + '</span>' : '') +
        '<span class="family-strength">' + (strength == null ? '—' : strength.toFixed(1)) +
        (delta == null ? '' : ' <em class="' + (delta > 0 ? 'up' : 'down') + '">' + (delta > 0 ? '+' : '') + delta.toFixed(1) + '</em>') + '</span>' +
        '</div>' +
        (branches ? '<div class="family-branches">' + branches + '</div>' : '') +
        '</div>';
    }).join('');
  }

  /* ---------- 题材：轮动候选 ---------- */
  function renderRotation() {
    const body = $('rotation-body');
    const meta = $('rotation-meta');
    if (!body) return;
    const data = state.data || {};
    const list = Array.isArray(data.rotation) ? data.rotation : null;
    if (!list || !list.length) {
      if (meta) meta.textContent = '数据生成中';
      body.innerHTML = '<div class="empty-state"><div class="empty-title">轮动候选待生成</div>' +
        '<div class="empty-sub">rotation 字段就绪后展示族内第二强 / 强度上升的切换候选。</div></div>';
      return;
    }
    if (meta) meta.textContent = list.length + ' 个候选';
    body.innerHTML = list.map(function (item) {
      const strength = toNum(item.strength);
      const delta = toNum(item.delta);
      return '<div class="rotation-card" data-name="' + esc(item.name) + '" title="点击筛明细">' +
        '<div class="rot-top">' +
        '<span class="rot-name">' + esc(item.name || '—') + '</span>' +
        (item.family ? '<span class="rot-family">' + esc(item.family) + '</span>' : '') +
        '<span class="rot-strength">' + (strength == null ? '—' : strength.toFixed(1)) +
        (delta == null ? '' : ' <em class="up">▲ +' + delta.toFixed(1) + '</em>') + '</span>' +
        '</div>' +
        '<div class="rot-meta">' +
        (item.zt_count != null ? '<span>涨停 ' + fmtInt(item.zt_count) + '</span>' : '') +
        (item.high ? '<span>' + esc(item.high) + '</span>' : '') +
        (item.days != null ? '<span>活跃 ' + fmtInt(item.days) + ' 天</span>' : '') +
        '</div>' +
        (item.reason ? '<div class="rot-reason">' + esc(item.reason) + '</div>' : '') +
        '</div>';
    }).join('');
    Array.prototype.forEach.call(body.querySelectorAll('.rotation-card'), function (card) {
      card.addEventListener('click', function () { selectThemeRow(card.dataset.name); });
    });
  }

  /* ---------- 事件驱动池 ---------- */
  function renderEvents() {
    const data = state.data || {};
    const events = Array.isArray(data.events) ? data.events : null;
    const tabsEl = $('event-tabs');
    const body = $('events-body');
    if (!tabsEl || !body) return;
    if (!events || !events.length) {
      tabsEl.innerHTML = '';
      body.innerHTML = '<div class="panel empty-state"><div class="empty-title">事件驱动池待生成</div>' +
        '<div class="empty-sub">events 字段就绪后按类型展示相关涨停股与关联快讯。</div></div>';
      return;
    }
    const types = events.map(function (ev) { return ev && ev.type; }).filter(Boolean);
    if (state.eventType !== 'all' && types.indexOf(state.eventType) < 0) state.eventType = 'all';
    const totalStocks = events.reduce(function (sum, ev) {
      return sum + (ev && Array.isArray(ev.stocks) ? ev.stocks.length : (toNum(ev && ev.count) || 0));
    }, 0);
    tabsEl.innerHTML = '<button type="button" class="event-type-tab' + (state.eventType === 'all' ? ' active' : '') + '" data-type="all" role="tab">全部<span class="cnt">' + fmtInt(totalStocks) + '</span></button>' +
      events.map(function (ev) {
        const count = Array.isArray(ev.stocks) ? ev.stocks.length : (toNum(ev.count) || 0);
        return '<button type="button" class="event-type-tab' + (state.eventType === ev.type ? ' active' : '') + '" data-type="' + esc(ev.type) + '" role="tab">' +
          esc(ev.type) + '<span class="cnt">' + fmtInt(ev.count != null ? ev.count : count) + '</span></button>';
      }).join('');
    Array.prototype.forEach.call(tabsEl.querySelectorAll('.event-type-tab'), function (btn) {
      btn.addEventListener('click', function () {
        state.eventType = btn.dataset.type || 'all';
        renderEvents();
      });
    });
    const list = state.eventType === 'all' ? events : events.filter(function (ev) { return ev.type === state.eventType; });
    body.innerHTML = list.map(function (ev) {
      const stocks = Array.isArray(ev.stocks) ? ev.stocks : [];
      const news = Array.isArray(ev.news) ? ev.news : [];
      const stockHTML = stocks.slice(0, 14).map(function (stock) {
        const reason = stock.reason ? String(stock.reason) : '';
        const shortReason = reason.length > 10 ? reason.slice(0, 10) + '…' : reason;
        return '<button type="button" class="event-stock" data-code="' + esc(stock.code) + '" data-name="' + esc(stock.name) + '" title="' + esc((stock.name || '') + ' ' + (stock.code || '') + (reason ? ' · ' + reason : '')) + '">' +
          esc(stock.name || stock.code || '—') + '<small>' + esc(shortReason) + '</small></button>';
      }).join('');
      const newsHTML = news.slice(0, 3).map(function (item) {
        const level = String(item.level || 'C').toUpperCase();
        const levelCls = level === 'A' || level === 'B' ? level.toLowerCase() : 'c';
        return '<div class="event-news-item" title="' + esc(item.brief || '') + '">' +
          '<span class="en-time">' + esc(String(item.time || '').slice(-5)) + '</span>' +
          '<span class="news-level level-' + levelCls + '">' + esc(level) + '</span>' +
          '<span class="en-brief">' + esc(item.brief || '') + '</span></div>';
      }).join('');
      return '<section class="event-card">' +
        '<div class="event-card-head"><span class="event-type">' + esc(ev.type || '—') + '</span>' +
        '<span class="event-count">' + fmtInt(ev.count != null ? ev.count : stocks.length) + ' 只涨停</span></div>' +
        (stockHTML ? '<div class="event-stocks">' + stockHTML + '</div>' : '') +
        (newsHTML ? '<div class="event-news">' + newsHTML + '</div>' : '') +
        '</section>';
    }).join('') || '<div class="panel empty-state"><div class="empty-title">暂无事件</div><div class="empty-sub">该类型下无事件数据。</div></div>';
    Array.prototype.forEach.call(body.querySelectorAll('.event-stock'), function (btn) {
      btn.addEventListener('click', function () { filterDetailByStock(btn.dataset.code, btn.dataset.name); });
    });
  }

  /* ============================================================
   * 20. v1.5：隔夜映射 / 风险雷达 / 全局搜索
   * ============================================================ */
  const OVERNIGHT_KEYS = ['usIXIC', 'usDJI', 'usNVDA', 'usTSLA', 'hf_CHA50CFD', 'hf_GC', 'hf_CL', 'fx_susdcnh'];

  function fmtSignedPct(value) {
    const num = toNum(value);
    if (num == null) return '—';
    const cls = num > 0 ? 'up' : num < 0 ? 'down' : 'flat';
    return '<span class="os-pct ' + cls + '">' + (num > 0 ? '+' : '') + num.toFixed(2) + '%</span>';
  }

  function renderOvernight() {
    const strip = $('overnight-strip');
    const quotesEl = $('overnight-quotes');
    const mappingEl = $('overnight-mapping');
    const wrap = $('ov-top-strip');
    if (!strip || !quotesEl || !mappingEl) return;
    const overnight = state.data && state.data.overnight;
    const quotes = overnight && Array.isArray(overnight.quotes) ? overnight.quotes : [];
    const mapping = overnight && Array.isArray(overnight.mapping) ? overnight.mapping : [];
    const summary = overnight && overnight.summary ? String(overnight.summary) : '';
    if (!quotes.length && !mapping.length && !summary) {
      strip.hidden = true;
      syncTopStrip();
      return;
    }
    const quoteMap = {};
    quotes.forEach(function (quote) { if (quote && quote.key) quoteMap[quote.key] = quote; });
    const ordered = OVERNIGHT_KEYS.map(function (key) { return quoteMap[key]; }).filter(Boolean);
    quotes.forEach(function (quote) {
      if (quote && ordered.indexOf(quote) < 0) ordered.push(quote);
    });
    const genDate = String((overnight && overnight.generated_at) || '').replace('T', ' ').slice(0, 16);
    const quoteDateLabel = function (quote) {
      const t = String((quote && quote.time) || '');
      const m = t.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      if (m) return m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
      const g = String((overnight && overnight.generated_at) || '');
      const gm = g.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      return gm ? gm[2].padStart(2, '0') + '-' + gm[3].padStart(2, '0') : '--';
    };
    const marketText = function (quote) {
      const m = String((quote && quote.market) || '');
      return m === 'US' ? '美股' : m === 'HK' ? '港股' : m === 'FUT' ? '期货' : m === 'FX' ? '汇率' : m;
    };
    quotesEl.innerHTML = ordered.map(function (quote) {
      const pct = toNum(quote.pct);
      const pctCls = pct != null && pct > 0 ? 'up' : pct != null && pct < 0 ? 'down' : '';
      const dLabel = quoteDateLabel(quote);
      const timeText = quote.time ? String(quote.time) : '—';
      return '<span class="os-quote" title="' + esc((quote.name || quote.key) + (quote.price == null ? '' : ' · 现价 ' + quote.price) + ' · ' + marketText(quote) + ' · 报价时间 ' + timeText) + '">' +
        '<span class="os-name">' + esc(quote.name || quote.key) + '</span>' +
        '<span class="os-date" title="报价日期 ' + esc(dLabel) + '（' + esc(marketText(quote) || '外盘') + '，休市日沿用上一交易日）">' + esc(dLabel) + '</span>' +
        '<span class="os-pct ' + pctCls + '">' + (pct == null ? '—' : (pct > 0 ? '+' : '') + pct.toFixed(2) + '%') + '</span>' +
        '</span>';
    }).join('');
    if (overnight && overnight.generated_at) {
      quotesEl.title = '外盘报价按各自最近报价时间标注日期（美股/港股休市日沿用上一交易日）；隔夜生成 ' + genDate;
    }
    mappingEl.innerHTML = mapping.slice(0, 4).map(function (item) {
      const direction = item.direction || '';
      const bearish = direction.indexOf('利空') >= 0;
      return '<button type="button" class="os-map-chip' + (bearish ? ' bearish' : '') + '" data-theme="' + esc(item.theme || '') + '" title="' +
        esc((item.trigger ? item.trigger + ' → ' : '') + (item.note || '') + '（点击跳题材页筛选）') + '">' +
        '<span class="om-theme">' + esc(item.theme || '—') + '</span>' +
        '<span class="om-dir">' + esc(direction || '—') + '</span>' +
        (item.strength ? '<span class="om-strength">' + esc(item.strength) + '</span>' : '') +
        '</button>';
    }).join('');
    Array.prototype.forEach.call(mappingEl.querySelectorAll('.os-map-chip'), function (chip) {
      chip.addEventListener('click', function () { focusThemeInRating(chip.dataset.theme); });
    });
    // 隔夜长 summary 移入 title/tooltip，不再占一行文字
    const legendTitle = '外盘报价按各自最近报价时间标注日期（美股/港股休市日沿用上一交易日）；隔夜生成 ' + genDate;
    if (overnight && overnight.generated_at) quotesEl.title = legendTitle;
    strip.title = [summary, legendTitle].filter(Boolean).join(' ｜ ');
    mappingEl.title = summary || '';
    strip.hidden = false;
    syncTopStrip();
  }

  function syncTopStrip() {
    const wrap = $('ov-top-strip');
    const strip = $('overnight-strip');
    const badge = $('risk-badge');
    if (!wrap) return;
    const stripVisible = strip && !strip.hidden;
    const badgeVisible = badge && !badge.hidden;
    wrap.hidden = !stripVisible && !badgeVisible;
  }

  function renderRiskBadge() {
    const badge = $('risk-badge');
    const text = $('risk-badge-text');
    const mid = $('risk-badge-mid');
    if (!badge) return;
    const risk = state.data && state.data.risk;
    const summary = risk && risk.summary ? risk.summary : null;
    const high = summary ? toNum(summary.high) : null;
    if (!summary || high == null || high <= 0) {
      badge.hidden = true;
      syncTopStrip();
      return;
    }
    const midCount = toNum(summary.mid);
    if (text) text.textContent = '高风险 ' + fmtInt(high) + ' 只';
    if (mid) mid.textContent = midCount != null && midCount > 0 ? '中风险 ' + fmtInt(midCount) + ' 只' : '';
    badge.title = '查看风险雷达：高风险 ' + fmtInt(high) + ' 只' + (midCount != null ? ' · 中风险 ' + fmtInt(midCount) + ' 只' : '');
    badge.hidden = false;
    syncTopStrip();
  }

  function renderRisk() {
    const data = state.data || {};
    const risk = data.risk;
    const summaryEl = $('risk-summary');
    const itemsBody = $('risk-items-body');
    const itemsMeta = $('risk-items-meta');
    const tagFilter = $('risk-tag-filter');
    const unlocksBody = $('risk-unlocks-body');
    const unlocksMeta = $('risk-unlocks-meta');
    const calBody = $('risk-calendar-body');
    const calMeta = $('risk-calendar-meta');
    if (!summaryEl || !itemsBody) return;
    if (!risk || typeof risk !== 'object') {
      summaryEl.innerHTML = '';
      tagFilter.innerHTML = '';
      if (itemsMeta) itemsMeta.textContent = '--';
      itemsBody.innerHTML = '<div class="empty-state"><div class="empty-title">风险数据生成中</div>' +
        '<div class="empty-sub">risk 字段就绪后自动展示风险公告、解禁日历与财经日历。</div></div>';
      if (unlocksBody) unlocksBody.innerHTML = '<div class="empty-state"><div class="empty-title">暂无解禁数据</div></div>';
      if (calBody) calBody.innerHTML = '<div class="empty-state"><div class="empty-title">暂无财经日历</div></div>';
      renderCalendarSection();
      return;
    }
    const summary = risk.summary || {};
    const items = Array.isArray(risk.items) ? risk.items.slice() : [];
    const unlocks = Array.isArray(risk.unlocks) ? risk.unlocks.slice() : [];
    const watchList = Array.isArray(risk.unlock_watch) ? risk.unlock_watch.slice() : [];
    const calendar = Array.isArray(data.calendar) ? data.calendar.slice() : (Array.isArray(risk.calendar) ? risk.calendar.slice() : []);
    const calendarKinds = { unlock: 0, ipo: 0, earnings: 0, other: 0 };
    calendar.forEach(function (item) { if (!item) return; const k = item.kind || 'other'; calendarKinds[k] = (calendarKinds[k] || 0) + 1; });
    const high = toNum(summary.high) || 0;
    const mid = toNum(summary.mid) || 0;
    const unlockCount = toNum(summary.unlock_count) != null ? toNum(summary.unlock_count) : unlocks.length;
    const watchCount = toNum(summary.unlock_watch_count) != null ? toNum(summary.unlock_watch_count) : watchList.length;
    const low = toNum(summary.low) || 0;
    const stocks = toNum(summary.stocks) != null ? toNum(summary.stocks) : items.length;
    const totalItems = toNum(summary.items) != null ? toNum(summary.items) : items.length;
    summaryEl.innerHTML =
      '<div class="risk-card high"><div class="rc-label">高风险</div><div class="rc-value">' + fmtInt(high) + '<small>只</small></div>' +
      '<div class="rc-sub">风险公告 ' + fmtInt(totalItems) + ' 条 · 覆盖 ' + fmtInt(summary.universe) + ' 只自选/持仓池</div>' +
      '<div class="rc-sub2">已合并为 ' + fmtInt(stocks) + ' 只股票</div></div>' +
      '<div class="risk-card mid"><div class="rc-label">中风险</div><div class="rc-value">' + fmtInt(mid) + '<small>只</small></div>' +
      '<div class="rc-sub">低风险 ' + fmtInt(low) + ' 只 · 关注公告进展，回避退潮期</div></div>' +
      '<div class="risk-card unlock"><div class="rc-label">解禁</div><div class="rc-value">' + fmtInt(unlockCount) + '<small>条</small></div>' +
      '<div class="rc-sub">关注池 ' + fmtInt(watchCount) + ' 只高亮</div></div>' +
      '<div class="risk-card calendar"><div class="rc-label">财经日历</div><div class="rc-value">' + fmtInt(calendar.length) + '<small>项</small></div>' +
      '<div class="rc-sub">解禁 ' + fmtInt(calendarKinds.unlock || 0) + ' · 新股 ' + fmtInt(calendarKinds.ipo || 0) +
      (calendarKinds.earnings ? ' · 财报 ' + fmtInt(calendarKinds.earnings) : '') + '（与明细同源）</div></div>';

    // 风险公告：同股合并（v2.2）；旧数据回退每公告一行
    const mergedMode = items.some(function (item) {
      return item && (item.risk_score != null || item.count != null || Array.isArray(item.titles));
    });
    const riskLevelOf = function (item) {
      const code = item && (item.level_code || item.risk_level);
      if (code === 'high' || code === '高') return 'high';
      if (code === 'mid' || code === '中') return 'mid';
      if (code === 'low' || code === '低') return 'low';
      return 'mid';
    };
    const levelMeta = { high: { label: '高', cls: 'high' }, mid: { label: '中', cls: 'mid' }, low: { label: '低', cls: 'low' } };
    const levelFilterEl = $('risk-level-filter');
    if (levelFilterEl) {
      if (!mergedMode) {
        levelFilterEl.innerHTML = '';
        levelFilterEl.hidden = true;
        state.riskLevel = 'all';
      } else {
        levelFilterEl.hidden = false;
        const levelCounts = { all: items.length, high: 0, mid: 0, low: 0 };
        items.forEach(function (item) { levelCounts[riskLevelOf(item)] += 1; });
        if (state.riskLevel !== 'all' && !levelCounts[state.riskLevel]) state.riskLevel = 'all';
        levelFilterEl.innerHTML = ['all', 'high', 'mid', 'low'].map(function (key) {
          const label = key === 'all' ? '全部' : levelMeta[key].label + '风险';
          return '<button type="button" class="risk-level-chip ' + (key === 'all' ? 'all' : levelMeta[key].cls) + (state.riskLevel === key ? ' active' : '') + '" data-level="' + key + '">' +
            label + '<span class="cnt">' + fmtInt(levelCounts[key]) + '</span></button>';
        }).join('');
        Array.prototype.forEach.call(levelFilterEl.querySelectorAll('.risk-level-chip'), function (chip) {
          chip.addEventListener('click', function () {
            state.riskLevel = chip.dataset.level || 'all';
            renderRisk();
          });
        });
      }
    }

    // 标签筛选（合并后 risk_tags / 旧格式 risk_tags）
    const tagCount = {};
    items.forEach(function (item) {
      (Array.isArray(item.risk_tags) ? item.risk_tags : []).forEach(function (tag) {
        if (tag) tagCount[tag] = (tagCount[tag] || 0) + 1;
      });
    });
    const tags = Object.keys(tagCount).sort(function (a, b) { return tagCount[b] - tagCount[a]; }).slice(0, 8);
    if (state.riskTag !== 'all' && tags.indexOf(state.riskTag) < 0) state.riskTag = 'all';
    if (tagFilter) {
      tagFilter.innerHTML = '<button type="button" class="risk-tag-chip' + (state.riskTag === 'all' ? ' active' : '') + '" data-tag="all">全部</button>' +
        tags.map(function (tag) {
          return '<button type="button" class="risk-tag-chip' + (state.riskTag === tag ? ' active' : '') + '" data-tag="' + esc(tag) + '" title="' + esc(tag + ' · ' + tagCount[tag] + ' 只') + '">' + esc(tag) + '</button>';
        }).join('');
      Array.prototype.forEach.call(tagFilter.querySelectorAll('.risk-tag-chip'), function (chip) {
        chip.addEventListener('click', function () {
          state.riskTag = chip.dataset.tag || 'all';
          renderRisk();
        });
      });
    }

    let filtered = items.filter(function (item) {
      if (mergedMode && state.riskLevel !== 'all' && riskLevelOf(item) !== state.riskLevel) return false;
      if (state.riskTag === 'all') return true;
      return Array.isArray(item.risk_tags) && item.risk_tags.indexOf(state.riskTag) >= 0;
    });
    if (mergedMode) {
      filtered = filtered.sort(function (a, b) {
        const sa = toNum(a.risk_score);
        const sb = toNum(b.risk_score);
        if (sa != null || sb != null) return (sb == null ? -999 : sb) - (sa == null ? -999 : sa);
        return 0;
      });
      if (itemsMeta) {
        itemsMeta.textContent = '显示 ' + Math.min(filtered.length, 80) + ' / ' + items.length + ' 只' +
          (toNum(summary.stocks) != null && toNum(summary.stocks) > items.length ? ' · 共 ' + fmtInt(summary.stocks) + ' 只已合并' : '');
      }
    } else {
      filtered = filtered.sort(function (a, b) {
        const rank = { high: 0, mid: 1, low: 2 };
        const ra = rank[a.risk_level] != null ? rank[a.risk_level] : 3;
        const rb = rank[b.risk_level] != null ? rank[b.risk_level] : 3;
        if (ra !== rb) return ra - rb;
        return String(b.notice_date || '').localeCompare(String(a.notice_date || ''));
      });
      if (itemsMeta) itemsMeta.textContent = '显示 ' + filtered.length + ' / ' + items.length + ' 条';
    }

    if (!filtered.length) {
      itemsBody.innerHTML = '<div class="empty-state"><div class="empty-title">' + (mergedMode ? '该筛选下暂无风险股票' : '该类型下暂无风险公告') + '</div>' +
        '<div class="empty-sub">切换上方等级/标签筛选或查看全部。</div></div>';
    } else if (mergedMode) {
      itemsBody.innerHTML = filtered.slice(0, 80).map(function (item) {
        const level = riskLevelOf(item);
        const meta = levelMeta[level];
        const score = toNum(item.risk_score);
        const scoreCls = score == null ? '' : score >= 60 ? 'risk-score-high' : score >= 30 ? 'risk-score-mid' : 'risk-score-low';
        const itemTags = (Array.isArray(item.risk_tags) ? item.risk_tags : []).slice(0, 3);
        const count = toNum(item.count) != null ? toNum(item.count) : (Array.isArray(item.titles) ? item.titles.length : null);
        const titles = Array.isArray(item.titles) ? item.titles : [];
        const dates = Array.isArray(item.dates) ? item.dates : [];
        const expanded = !!state.riskExpanded[item.code];
        const titleLines = titles.slice(0, 6).map(function (title, index) {
          return '<div class="risk-title-line"><span class="rtt-date">' + esc(dates[index] || '') + '</span>' +
            '<span class="rtt-title" title="' + esc(title || '') + '">' + esc(title || '—') + '</span></div>';
        }).join('') || '<div class="risk-titles-empty">暂无公告标题</div>';
        return '<div class="risk-merged risk-lvl-' + level + '" data-code="' + esc(item.code || '') + '" data-level="' + level + '">' +
          '<div class="risk-merged-head" role="button" tabindex="0" aria-expanded="' + expanded + '" title="点击展开/收起公告标题列表">' +
          '<span class="risk-score-badge ' + scoreCls + '" title="加权风险指数（0-100）">' + (score == null ? '—' : score.toFixed(1)) + '</span>' +
          '<span class="risk-level-tag risk-level-' + level + '">' + esc(meta.label) + '</span>' +
          '<button type="button" class="risk-stock" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" title="点击在涨停明细中筛选该股">' + esc(item.name || '—') + '</button>' +
          '<span class="risk-stock-code">' + esc(item.code || '') + '</span>' +
          (count != null ? '<span class="risk-count-badge" title="合并公告条数">' + fmtInt(count) + ' 条</span>' : '') +
          '<span class="risk-item-tags risk-merged-tags">' + itemTags.map(function (tag) {
            return '<span class="risk-item-tag ' + level + '">' + esc(tag) + '</span>';
          }).join('') + '</span>' +
          '<span class="risk-latest-title" title="' + esc(item.latest_title || '') + '">' + esc(item.latest_title || '—') + '</span>' +
          '<span class="risk-latest-date">' + esc(item.latest_date || '') + '</span>' +
          '<span class="risk-caret">' + (expanded ? '▴' : '▾') + '</span>' +
          '</div>' +
          '<div class="risk-titles"' + (expanded ? '' : ' hidden') + '>' + titleLines + '</div>' +
          '</div>';
      }).join('');
      Array.prototype.forEach.call(itemsBody.querySelectorAll('.risk-merged'), function (row) {
        const head = row.querySelector('.risk-merged-head');
        const titlesEl = row.querySelector('.risk-titles');
        const caret = row.querySelector('.risk-caret');
        const code = row.dataset.code;
        const toggle = function () {
          const nextExpanded = titlesEl.hidden;
          titlesEl.hidden = !nextExpanded;
          row.classList.toggle('expanded', nextExpanded);
          if (head) head.setAttribute('aria-expanded', String(nextExpanded));
          if (caret) caret.textContent = nextExpanded ? '▴' : '▾';
          state.riskExpanded[code] = nextExpanded;
        };
        if (head) {
          head.addEventListener('click', function (event) {
            if (event.target && event.target.closest && event.target.closest('.risk-stock')) return;
            toggle();
          });
          head.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              toggle();
            }
          });
        }
        Array.prototype.forEach.call(row.querySelectorAll('.risk-stock'), function (btn) {
          btn.addEventListener('click', function (event) {
            if (event && event.stopPropagation) event.stopPropagation();
            filterDetailByStock(btn.dataset.code, btn.dataset.name);
          });
        });
      });
    } else {
      itemsBody.innerHTML = filtered.slice(0, 80).map(function (item) {
        const level = item.risk_level === 'high' ? 'high' : 'mid';
        const tagsHTML = (Array.isArray(item.risk_tags) ? item.risk_tags : []).slice(0, 3).map(function (tag) {
          return '<span class="risk-item-tag">' + esc(tag) + '</span>';
        }).join('');
        return '<div class="risk-item">' +
          '<span class="risk-level-tag ' + level + '">' + (level === 'high' ? '高风险' : '中风险') + '</span>' +
          '<div class="risk-item-main">' +
          '<div class="risk-item-head">' +
          '<button type="button" class="risk-stock" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" title="点击在涨停明细中筛选该股">' + esc(item.name || '—') + '</button>' +
          '<span class="risk-stock-code">' + esc(item.code || '') + '</span>' +
          '<span class="risk-item-tags">' + tagsHTML + '</span>' +
          '</div>' +
          '<div class="risk-item-title" title="' + esc(item.title || '') + '">' + esc(item.title || '—') + '</div>' +
          '</div>' +
          '<span class="risk-item-date">' + esc(item.notice_date || '') + '</span>' +
          '</div>';
      }).join('');
      Array.prototype.forEach.call(itemsBody.querySelectorAll('.risk-stock'), function (btn) {
        btn.addEventListener('click', function () { filterDetailByStock(btn.dataset.code, btn.dataset.name); });
      });
    }

    // 解禁日历：合并 unlocks + watch-only，按日期分组，未来 14 天优先
    const seen = {};
    const unlockRows = [];
    unlocks.forEach(function (row) {
      if (!row || !row.code) return;
      seen[row.code + '_' + row.free_date] = true;
      unlockRows.push(row);
    });
    watchList.forEach(function (row) {
      if (!row || !row.code) return;
      const key = row.code + '_' + row.free_date;
      if (seen[key]) return;
      seen[key] = true;
      unlockRows.push(row);
    });
    const baseDate = String((risk.date || data.date || '')).slice(0, 10);
    const baseMs = baseDate ? Date.parse(baseDate + 'T00:00:00') : NaN;
    const windowEnd = isNaN(baseMs) ? NaN : baseMs + 14 * 86400000;
    let windows = unlockRows.filter(function (row) {
      const ms = Date.parse(String(row.free_date || '') + 'T00:00:00');
      if (isNaN(ms) || isNaN(baseMs)) return false;
      return ms >= baseMs && ms <= windowEnd;
    });
    const inWindow = windows.length > 0;
    if (!inWindow) windows = unlockRows.slice();
    windows.sort(function (a, b) {
      return String(a.free_date || '').localeCompare(String(b.free_date || ''));
    });
    const groups = {};
    windows.forEach(function (row) {
      const day = String(row.free_date || '未知').slice(0, 10);
      if (!groups[day]) groups[day] = [];
      groups[day].push(row);
    });
    const abnormalCount = windows.filter(function (row) { const ri = unlockRatioInfo(row && row.ratio); return !!(ri && ri.abnormal); }).length;
    if (unlocksMeta) unlocksMeta.textContent = (inWindow ? '未来 14 天 · ' : '') + windows.length + ' 条' +
      (watchCount ? ' · 关注池 ' + fmtInt(watchCount) : '') +
      (abnormalCount ? ' · ⚠ 解禁比例异常 ' + fmtInt(abnormalCount) + ' 条（ratio>1，口径待核对）' : '');
    if (!windows.length) {
      unlocksBody.innerHTML = '<div class="empty-state"><div class="empty-title">暂无解禁数据</div>' +
        '<div class="empty-sub">未来 14 天无解禁，或数据生成中。</div></div>';
    } else {
      unlocksBody.innerHTML = Object.keys(groups).sort().map(function (day) {
        const rows = groups[day].slice(0, 12);
        return '<div class="unlock-day">' +
          '<div class="unlock-day-head"><span class="ud-date">' + esc(day) + '</span><span class="ud-count">' + rows.length + ' 只</span></div>' +
          rows.map(function (row) {
            const ratioInfo = unlockRatioInfo(row.ratio);
            const ratioText = ratioInfo ? ratioInfo.text : '—';
            const inWatch = row.in_watch === true || watchList.some(function (w) { return w && w.code === row.code && w.free_date === row.free_date; });
            const meta = [
              toNum(row.shares_wan) != null ? fmtInt(row.shares_wan) + ' 万股' : '',
              ratioText ? '占股本 ' + ratioText + (ratioInfo && ratioInfo.abnormal ? ' ⚠' : '') : '',
              ratioInfo && ratioInfo.abnormal ? '解禁比例口径异常，待后端核对' : '',
              row.shares_type ? String(row.shares_type).replace(/限售股份$/, '') : ''
            ].filter(Boolean).join(' · ');
            return '<div class="unlock-row' + (inWatch ? ' is-watch' : '') + '" data-code="' + esc(row.code) + '" data-name="' + esc(row.name) + '" title="' + esc((row.name || '') + ' ' + (row.code || '') + ' · ' + (meta || '') + '（点击筛明细）') + '">' +
              '<span class="unlock-name">' + esc(row.name || '—') + '</span>' +
              '<span class="unlock-code">' + esc(row.code || '') + '</span>' +
              (inWatch ? '<span class="unlock-watch-tag">关注池</span>' : '') +
              '<span class="unlock-meta">' + esc(meta || '—') + '</span>' +
              '</div>';
          }).join('') +
          '</div>';
      }).join('');
      Array.prototype.forEach.call(unlocksBody.querySelectorAll('.unlock-row'), function (row) {
        row.addEventListener('click', function () { filterDetailByStock(row.dataset.code, row.dataset.name); });
      });
    }

    // 财经日历（v1.6：顶层 calendar 三类合并，支持类型筛选）
    renderCalendarSection();
  }

  /* ---------- 题材页：聚焦/筛选指定题材（隔夜映射 chip 与搜索跳转用） ---------- */
  function focusThemeInRating(name) {
    const themeName = String(name || '').trim();
    if (!themeName) return;
    state.ratingKind = 'theme';
    setUiPref('ratingKind', 'theme');
    activatePage('themes', { noScroll: true });
    state.ratingFilter = themeName;
    renderThemeRating();
    const panel = $('panel-theme-rating');
    if (panel && panel.scrollIntoView) panel.scrollIntoView({ block: 'start' });
    const matched = (Array.isArray(state.data && state.data.themes) ? state.data.themes : []).filter(function (theme) {
      return themeMatchesFilter(theme, themeName);
    }).length;
    toast(matched ? 'info' : 'warn', matched
      ? '已聚焦题材「' + themeName + '」：' + matched + ' 行匹配'
      : '题材榜中未找到「' + themeName + '」，已保留全部题材');
  }

  function themeMatchesFilter(theme, filter) {
    if (!theme || !filter) return true;
    const needle = String(filter).toLowerCase();
    const haystack = [theme.name, theme.family, theme.source].map(function (value) {
      return value == null ? '' : String(value).toLowerCase();
    }).join(' ');
    return haystack.indexOf(needle) >= 0;
  }

  /* ---------- 全局搜索 ---------- */
  function buildSearchEntries() {
    const data = state.data || {};
    const stocks = [];
    const seenCodes = {};
    (Array.isArray(data.zt_detail) ? data.zt_detail : []).forEach(function (row) {
      if (!row || !row.code || seenCodes[row.code]) return;
      seenCodes[row.code] = true;
      stocks.push({
        kind: 'stock',
        code: row.code,
        name: row.name || '',
        sub: [row.industry, row.ths_industry, row.theme].filter(Boolean).join(' · '),
        searchText: [row.code, row.name, row.industry, row.ths_industry, row.theme,
          Array.isArray(row.ths_concepts) ? row.ths_concepts.join(' ') : '', row.reason].map(function (v) {
          return v == null ? '' : String(v).toLowerCase();
        }).join(' ')
      });
    });
    const themes = [];
    const seenThemes = {};
    (Array.isArray(data.themes) ? data.themes : []).forEach(function (theme) {
      if (!theme || !theme.name || seenThemes[theme.name]) return;
      seenThemes[theme.name] = true;
      themes.push({
        kind: 'theme',
        name: theme.name,
        sub: theme.family || '',
        searchText: [theme.name, theme.family].map(function (v) { return v == null ? '' : String(v).toLowerCase(); }).join(' ')
      });
    });
    (Array.isArray(data.families) ? data.families : []).forEach(function (family) {
      if (!family || !family.name || seenThemes['fam:' + family.name]) return;
      seenThemes['fam:' + family.name] = true;
      themes.push({ kind: 'theme', name: family.name, sub: '题材族', searchText: String(family.name).toLowerCase() });
    });
    const events = [];
    const seenEvents = {};
    (Array.isArray(data.events) ? data.events : []).forEach(function (event) {
      if (!event || !event.type || seenEvents[event.type]) return;
      seenEvents[event.type] = true;
      events.push({
        kind: 'event',
        name: event.type,
        sub: (event.count != null ? event.count + ' 只涨停' : '') + (Array.isArray(event.stocks) ? ' · ' + event.stocks.slice(0, 3).map(function (s) { return s.name; }).join('/') : ''),
        searchText: String(event.type).toLowerCase()
      });
    });
    return { stocks: stocks, themes: themes, events: events };
  }

  function globalSearchRender() {
    const input = $('global-search-input');
    const box = $('global-search-results');
    if (!input || !box) return;
    const query = String(state.searchQuery || '').trim().toLowerCase();
    if (!query) {
      box.hidden = true;
      box.innerHTML = '';
      input.setAttribute('aria-expanded', 'false');
      state.searchItems = [];
      state.searchActive = -1;
      return;
    }
    const index = buildSearchEntries();
    const match = function (item) { return item.searchText.indexOf(query) >= 0; };
    const groups = [
      { title: '股票', items: index.stocks.filter(match).slice(0, 5) },
      { title: '题材', items: index.themes.filter(match).slice(0, 4) },
      { title: '事件', items: index.events.filter(match).slice(0, 4) }
    ];
    const flat = [];
    let html = '';
    groups.forEach(function (group) {
      if (!group.items.length) return;
      html += '<div class="gs-group-title">' + esc(group.title) + '</div>';
      group.items.forEach(function (item) {
        const idx = flat.length;
        flat.push(item);
        html += '<button type="button" class="gs-item" role="option" data-idx="' + idx + '">' +
          '<span class="gs-name">' + esc(item.name) + '</span>' +
          (item.kind === 'stock' ? '<span class="gs-code">' + esc(item.code) + '</span>' : '') +
          '<span class="gs-kind">' + esc(item.kind === 'stock' ? '股票' : item.kind === 'theme' ? '题材' : '事件') + '</span>' +
          (item.sub ? '<span class="gs-sub">' + esc(item.sub) + '</span>' : '') +
          '</button>';
      });
    });
    if (!flat.length) {
      html = '<div class="gs-empty">未找到「' + esc(state.searchQuery) + '」相关股票 / 题材 / 事件</div>';
    }
    box.innerHTML = html;
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    state.searchItems = flat;
    state.searchActive = flat.length ? 0 : -1;
    globalSearchHighlight();
    Array.prototype.forEach.call(box.querySelectorAll('.gs-item'), function (btn) {
      btn.addEventListener('click', function (event) {
        event.preventDefault();
        const idx = Number(btn.dataset.idx);
        if (!isNaN(idx) && flat[idx]) globalSearchSelect(flat[idx]);
      });
    });
  }

  function globalSearchHighlight() {
    const box = $('global-search-results');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('.gs-item'), function (btn) {
      const active = Number(btn.dataset.idx) === state.searchActive;
      btn.classList.toggle('active', active);
      if (active && btn.scrollIntoView) btn.scrollIntoView({ block: 'nearest' });
    });
  }

  function globalSearchMove(delta) {
    const items = state.searchItems || [];
    if (!items.length) return;
    state.searchActive = (state.searchActive + delta + items.length) % items.length;
    globalSearchHighlight();
  }

  function globalSearchSelect(item) {
    if (!item) return;
    const input = $('global-search-input');
    const box = $('global-search-results');
    if (box) box.hidden = true;
    if (input) {
      input.value = '';
      input.blur();
    }
    state.searchQuery = '';
    state.searchItems = [];
    state.searchActive = -1;
    if (item.kind === 'stock') {
      filterDetailByStock(item.code, item.name);
    } else if (item.kind === 'theme') {
      focusThemeInRating(item.name);
    } else if (item.kind === 'event') {
      state.eventType = item.name;
      activatePage('events', { noScroll: true });
      renderEvents();
      toast('info', '已切到事件「' + item.name + '」');
    }
  }

  function globalSearchClose() {
    const box = $('global-search-results');
    if (box) box.hidden = true;
    const input = $('global-search-input');
    if (input) input.setAttribute('aria-expanded', 'false');
    state.searchItems = [];
    state.searchActive = -1;
  }

  /* ============================================================
   * 21. v1.6：龙虎榜 / 财经日历升级 / 明细榜标记
   * ============================================================ */
  const LHB_TAG_ORDER = ['机构净买', '游资净买', '北向参与', '量化席位', '量化/散户席位'];

  function fmtYi(value) {
    const n = toNum(value);
    if (n == null) return '—';
    const yi = n / 1e8;
    return (yi > 0 ? '+' : '') + yi.toFixed(2) + '亿';
  }

  function lhbNetClass(value) {
    const n = toNum(value);
    if (n == null) return '';
    return n > 0 ? 'up' : n < 0 ? 'down' : '';
  }

  function lhbTagClass(tag) {
    const text = String(tag || '');
    if (text.indexOf('机构') >= 0) return 'inst';
    if (text.indexOf('游资') >= 0) return 'youzi';
    if (text.indexOf('北向') >= 0) return 'north';
    if (text.indexOf('量化') >= 0) return 'quant';
    return 'other';
  }

  function lhbTagsHTML(tags, limit) {
    const list = (Array.isArray(tags) ? tags.filter(Boolean) : []).slice(0, limit || 4);
    return list.map(function (tag) {
      return '<span class="lhb-tag ' + lhbTagClass(tag) + '">' + esc(tag) + '</span>';
    }).join('');
  }

  function renderLhbToday() {
    const panel = $('panel-lhb');
    if (!panel) return;
    const lhb = state.data && state.data.lhb;
    const items = lhb && Array.isArray(lhb.items) ? lhb.items.slice() : [];
    if (!lhb || !items.length) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const summary = lhb.summary || {};
    const summaryEl = $('lhb-summary');
    const body = $('lhb-body');
    const meta = $('lhb-meta');
    const filterEl = $('lhb-tag-filter');
    const expandBtn = $('lhb-expand');
    const count = toNum(summary.count) != null ? toNum(summary.count) : items.length;
    if (summaryEl) {
      const summaryItems = [
        { label: '上榜', value: fmtInt(count) + ' 只', cls: '' },
        { label: '净买合计', value: fmtYi(summary.net_buy_total), cls: lhbNetClass(summary.net_buy_total) },
        { label: '机构净买', value: fmtYi(summary.inst_net), cls: lhbNetClass(summary.inst_net) },
        { label: '游资净买', value: fmtYi(summary.youzi_net), cls: lhbNetClass(summary.youzi_net) }
      ];
      summaryEl.innerHTML = summaryItems.map(function (item) {
        return '<div class="lhb-stat" title="' + esc(item.label) + '：' + esc(item.value) + '">' +
          '<span class="lhb-stat-label">' + esc(item.label) + '</span>' +
          '<span class="lhb-stat-value ' + item.cls + '">' + esc(item.value) + '</span></div>';
      }).join('');
    }

    // tag 统计与筛选
    const tagCounts = {};
    items.forEach(function (item) {
      (Array.isArray(item.tags) ? item.tags : []).forEach(function (tag) {
        if (tag) tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });
    const tagKeys = Object.keys(tagCounts).sort(function (a, b) {
      const ia = LHB_TAG_ORDER.indexOf(a);
      const ib = LHB_TAG_ORDER.indexOf(b);
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      return tagCounts[b] - tagCounts[a];
    }).slice(0, 8);
    if (state.lhbTag !== 'all' && tagKeys.indexOf(state.lhbTag) < 0) state.lhbTag = 'all';
    if (filterEl) {
      filterEl.innerHTML = '<button type="button" class="lhb-tag-chip' + (state.lhbTag === 'all' ? ' active' : '') + '" data-tag="all">全部<span class="cnt">' + items.length + '</span></button>' +
        tagKeys.map(function (tag) {
          return '<button type="button" class="lhb-tag-chip ' + lhbTagClass(tag) + (state.lhbTag === tag ? ' active' : '') + '" data-tag="' + esc(tag) + '" title="' + esc(tag + ' · ' + tagCounts[tag] + ' 只') + '">' +
            esc(tag) + '<span class="cnt">' + tagCounts[tag] + '</span></button>';
        }).join('');
      Array.prototype.forEach.call(filterEl.querySelectorAll('.lhb-tag-chip'), function (chip) {
        chip.addEventListener('click', function () {
          state.lhbTag = chip.dataset.tag || 'all';
          renderLhb();
        });
      });
    }

    const filtered = state.lhbTag === 'all' ? items : items.filter(function (item) {
      return Array.isArray(item.tags) && item.tags.indexOf(state.lhbTag) >= 0;
    });
    const limit = state.lhbExpanded ? 40 : 15;
    const shown = filtered.slice(0, limit);
    if (meta) {
      meta.textContent = (lhb.date || '') + ' · 上榜 ' + fmtInt(count) + ' 只 · 净买 ' + fmtYi(summary.net_buy_total) +
        ' · 显示 ' + Math.min(filtered.length, limit) + '/' + filtered.length;
    }
    if (body) {
      if (!shown.length) {
        body.innerHTML = '<div class="empty-state"><div class="empty-title">该标签下暂无龙虎榜</div>' +
          '<div class="empty-sub">切换上方标签或查看全部。</div></div>';
      } else {
        body.innerHTML = '<div class="lhb-head"><span>股票</span><span class="num">净买额</span><span>上榜原因</span><span>席位标签</span><span class="num">换手</span><span class="num">次日涨幅</span></div>' +
          shown.map(function (item) {
            const tags = Array.isArray(item.tags) ? item.tags : [];
            const reason = item.reason ? String(item.reason) : '';
            const d1 = toNum(item.d1);
            const turnover = toNum(item.turnover);
            const titleBits = [
              '净买 ' + fmtYi(item.net_amt),
              toNum(item.buy_amt) != null ? '买入 ' + fmtYi(item.buy_amt) : '',
              toNum(item.sell_amt) != null ? '卖出 ' + fmtYi(item.sell_amt) : '',
              tags.join('·')
            ].filter(Boolean).join('｜');
            return '<div class="lhb-row" title="' + esc(titleBits) + '">' +
              '<button type="button" class="lhb-stock" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" title="点击在涨停明细中筛选">' +
              esc(item.name || '—') + '<small>' + esc(item.code || '') + '</small></button>' +
              '<span class="num lhb-net ' + lhbNetClass(item.net_amt) + '">' + fmtYi(item.net_amt) + '</span>' +
              '<span class="lhb-reason" title="' + esc(reason) + '">' + esc(reason.length > 16 ? reason.slice(0, 16) + '…' : (reason || '—')) + '</span>' +
              '<span class="lhb-tags">' + (tags.length ? lhbTagsHTML(tags, 3) : '<span class="lhb-none">—</span>') + '</span>' +
              '<span class="num lhb-turnover">' + (turnover == null ? '—' : turnover.toFixed(1) + '%') + '</span>' +
              '<span class="num lhb-d1 ' + (d1 == null ? '' : d1 > 0 ? 'up' : d1 < 0 ? 'down' : '') + '">' + (d1 == null ? '—' : (d1 > 0 ? '+' : '') + d1.toFixed(2) + '%') + '</span>' +
              '</div>';
          }).join('');
        Array.prototype.forEach.call(body.querySelectorAll('.lhb-stock'), function (btn) {
          btn.addEventListener('click', function () { filterDetailByStock(btn.dataset.code, btn.dataset.name); });
        });
      }
    }
    if (expandBtn) {
      const needExpand = filtered.length > 15;
      expandBtn.hidden = !needExpand;
      expandBtn.textContent = state.lhbExpanded ? '收起 ▴' : '展开全部 ' + Math.min(filtered.length, 40) + ' 条 ▾';
      expandBtn.onclick = function () {
        state.lhbExpanded = !state.lhbExpanded;
        renderLhb();
      };
    }
  }

  /* ============================================================
   * 22. v1.7：龙虎榜「席位胜率」视图
   * ============================================================ */
  const LHB_STATS_FILTERS = [
    { key: 'all', label: '全部' },
    { key: 'youzi', label: '知名游资' },
    { key: 'institution', label: '机构' },
    { key: 'northbound', label: '北向' },
    { key: 'count', label: '高频' }
  ];

  function lhbKindClass(kind) {
    if (kind === 'institution') return 'inst';
    if (kind === 'youzi') return 'youzi';
    if (kind === 'northbound') return 'north';
    if (kind === 'retail') return 'quant';
    return 'other';
  }

  function lhbWinRateClass(rate) {
    const n = toNum(rate);
    if (n == null) return 'na';
    return n >= 55 ? 'high' : n >= 45 ? 'mid' : 'low';
  }

  function lhbSignedPct(value) {
    const n = toNum(value);
    if (n == null) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }

  function renderLhb() {
    const panel = $('panel-lhb');
    if (!panel) return;
    const data = state.data || {};
    const lhb = data.lhb;
    const stats = data.lhb_stats;
    const hasToday = !!(lhb && Array.isArray(lhb.items) && lhb.items.length);
    const hasStats = !!(stats && Array.isArray(stats.by_kind) && stats.by_kind.length);
    if (!hasToday && !hasStats) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const tabs = $('lhb-view-tabs');
    const statsTab = tabs ? tabs.querySelector('[data-view="stats"]') : null;
    if (statsTab) statsTab.hidden = !hasStats;
    if (!hasStats || (state.lhbView !== 'today' && state.lhbView !== 'stats')) state.lhbView = 'today';
    if (tabs) {
      Array.prototype.forEach.call(tabs.querySelectorAll('.lhb-view-tab'), function (btn) {
        const active = btn.dataset.view === state.lhbView;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
    }
    const isStats = state.lhbView === 'stats' && hasStats;
    const todayIds = ['lhb-summary', 'lhb-body', 'lhb-today-footer'];
    todayIds.forEach(function (id) { const el = $(id); if (el) el.hidden = isStats; });
    const tagFilter = $('lhb-tag-filter');
    if (tagFilter) tagFilter.style.display = isStats ? 'none' : '';
    const statsWrap = $('lhb-stats');
    if (statsWrap) statsWrap.hidden = !isStats;
    if (isStats) {
      renderLhbStats(stats);
    } else if (hasToday) {
      renderLhbToday();
    } else {
      const meta = $('lhb-meta');
      if (meta) meta.textContent = '暂无今日龙虎榜';
      const summaryEl = $('lhb-summary');
      if (summaryEl) summaryEl.innerHTML = '';
      const body = $('lhb-body');
      if (body) body.innerHTML = '<div class="empty-state"><div class="empty-title">暂无今日龙虎榜</div>' +
        '<div class="empty-sub">可切换到「席位胜率」查看历史席位表现。</div></div>';
    }
  }

  function renderLhbStats(stats) {
    const summaryEl = $('lhb-stats-summary');
    const kindEl = $('lhb-kind-cards');
    const filterEl = $('lhb-stats-filter');
    const metaEl = $('lhb-stats-meta');
    const body = $('lhb-stats-body');
    const expandBtn = $('lhb-stats-expand');
    const noteEl = $('lhb-stats-note');
    if (!summaryEl || !kindEl || !body) return;
    const sample = stats.sample || {};
    const range = Array.isArray(stats.date_range) ? stats.date_range : [];
    const windowDays = toNum(stats.window_days);
    const minSamples = toNum(stats.min_samples) != null ? toNum(stats.min_samples) : 5;
    const summaryChips = [
      { label: '统计窗口', value: (windowDays != null ? '近 ' + fmtInt(windowDays) + ' 交易日' : '—') },
      { label: '日期范围', value: range.length >= 2 ? (range[0] + ' ~ ' + range[1]) : '—' },
      { label: '上榜天数', value: sample.lhb_days != null ? fmtInt(sample.lhb_days) + ' 天' : '—' },
      { label: '席位样本', value: sample.seat_rows != null ? fmtInt(sample.seat_rows) : '—' },
      { label: '达标席位', value: sample.qualified_seats != null ? fmtInt(sample.qualified_seats) + ' 个' : '—' }
    ];
    summaryEl.innerHTML = summaryChips.map(function (chip) {
      return '<div class="lhbs-chip"><span class="lhbs-chip-label">' + esc(chip.label) + '</span><span class="lhbs-chip-value">' + esc(chip.value) + '</span></div>';
    }).join('');
    const headerMeta = $('lhb-meta');
    if (headerMeta) {
      headerMeta.textContent = '席位胜率 · 近 ' + fmtInt(windowDays != null ? windowDays : 60) + ' 交易日 · 样本 ' +
        fmtInt(sample.seat_rows) + ' · 达标 ' + fmtInt(sample.qualified_seats) + ' 个';
    }

    const byKind = Array.isArray(stats.by_kind) ? stats.by_kind : [];
    kindEl.innerHTML = byKind.map(function (item) {
      const rate = toNum(item.d1_win_rate);
      const cls = lhbWinRateClass(rate);
      const d1n = toNum(item.d1_n) != null ? toNum(item.d1_n) : toNum(item.count);
      return '<div class="lhbs-kind-card ' + lhbKindClass(item.kind) + '" title="' + esc((item.kind_label || item.kind) + ' · 次日胜率 ' + (rate == null ? '—' : rate.toFixed(1) + '%') + ' · 样本 ' + fmtInt(d1n) + ' · 平均次日 ' + lhbSignedPct(item.avg_d1)) + '">' +
        '<div class="lhbs-kc-head"><span class="lhbs-kc-label">' + esc(item.kind_label || item.kind || '—') + '</span>' +
        '<span class="lhbs-kc-sample">样本 ' + fmtInt(d1n) + '</span></div>' +
        '<div class="lhbs-kc-rate ' + cls + '">' + (rate == null ? '—' : rate.toFixed(1) + '%') + '</div>' +
        '<div class="lhbs-kc-sub">平均次日 <span class="' + (toNum(item.avg_d1) > 0 ? 'up' : toNum(item.avg_d1) < 0 ? 'down' : '') + '">' + esc(lhbSignedPct(item.avg_d1)) + '</span></div>' +
        '</div>';
    }).join('');

    if (state.lhbStatsFilter !== 'all' && !LHB_STATS_FILTERS.some(function (item) { return item.key === state.lhbStatsFilter; })) {
      state.lhbStatsFilter = 'all';
    }
    if (filterEl) {
      filterEl.innerHTML = LHB_STATS_FILTERS.map(function (item) {
        return '<button type="button" class="lhbs-filter-chip' + (state.lhbStatsFilter === item.key ? ' active' : '') + '" data-filter="' + item.key + '">' + esc(item.label) + '</button>';
      }).join('');
      Array.prototype.forEach.call(filterEl.querySelectorAll('.lhbs-filter-chip'), function (chip) {
        chip.addEventListener('click', function () {
          state.lhbStatsFilter = chip.dataset.filter || 'all';
          renderLhbStats(stats);
        });
      });
    }

    const topSeats = Array.isArray(stats.top_seats) ? stats.top_seats.slice() : [];
    const topByCount = Array.isArray(stats.top_by_count) ? stats.top_by_count.slice() : [];
    const youziList = Array.isArray(stats.youzi) ? stats.youzi.slice() : [];
    let list;
    if (state.lhbStatsFilter === 'count') list = topByCount;
    else if (state.lhbStatsFilter === 'all') list = topSeats;
    else if (state.lhbStatsFilter === 'youzi') {
      const youziSeats = topSeats.filter(function (item) { return item.kind === 'youzi'; });
      list = youziSeats.length ? youziSeats : youziList;
    }
    else list = topSeats.filter(function (item) { return item.kind === state.lhbStatsFilter; });

    const limit = state.lhbStatsExpanded ? 30 : 15;
    const shown = list.slice(0, limit);
    if (metaEl) {
      metaEl.textContent = '显示 ' + Math.min(list.length, limit) + '/' + list.length +
        ' · 样本≥' + fmtInt(minSamples) + ' · 窗口' + (windowDays != null ? ' ' + fmtInt(windowDays) + ' 日' : '');
    }
    if (!shown.length) {
      body.innerHTML = '<div class="empty-state"><div class="empty-title">该筛选下暂无达标席位</div>' +
        '<div class="empty-sub">可切换「全部」或等待历史龙虎榜回补更多样本。</div></div>';
    } else {
      body.innerHTML = '<div class="lhbs-head"><span>席位</span><span>类型</span><span class="num">上榜</span><span>次日胜率</span><span class="num">均次日</span><span class="num">均3日</span><span class="num">均5日</span><span class="num">累计净买</span><span class="num">最近</span></div>' +
        shown.map(function (item) {
          const kindLabel = item.kind_label || item.kind || '—';
          const rate = toNum(item.d1_win_rate);
          const rateCls = lhbWinRateClass(rate);
          const barWidth = rate == null ? 0 : Math.max(2, Math.min(100, rate));
          const label = item.label || item.dept || '—';
          const youzi = item.kind === 'youzi';
          const title = [item.dept, kindLabel, '上榜 ' + fmtInt(item.count) + ' 次',
            '次日胜率 ' + (rate == null ? '—' : rate.toFixed(1) + '%'),
            '平均次日 ' + lhbSignedPct(item.avg_d1), '平均3日 ' + lhbSignedPct(item.avg_d2), '平均5日 ' + lhbSignedPct(item.avg_d5),
            '累计净买 ' + fmtYi(item.net_total), '最近 ' + (item.last_date || '—')].join('｜');
          return '<div class="lhbs-row" title="' + esc(title) + '">' +
            '<span class="lhbs-seat' + (youzi ? ' is-youzi' : '') + '">' + esc(label) + '</span>' +
            '<span class="lhbs-kind-tag ' + lhbKindClass(item.kind) + '">' + esc(kindLabel) + '</span>' +
            '<span class="num">' + fmtInt(item.count) + '</span>' +
            '<span class="lhbs-rate-cell"><span class="lhbs-bar ' + rateCls + '"><i style="width:' + barWidth.toFixed(1) + '%"></i></span>' +
            '<span class="lhbs-rate ' + rateCls + '">' + (rate == null ? '—' : rate.toFixed(1) + '%') + '</span></span>' +
            '<span class="num ' + (toNum(item.avg_d1) > 0 ? 'up' : toNum(item.avg_d1) < 0 ? 'down' : '') + '">' + lhbSignedPct(item.avg_d1) + '</span>' +
            '<span class="num ' + (toNum(item.avg_d2) > 0 ? 'up' : toNum(item.avg_d2) < 0 ? 'down' : '') + '">' + lhbSignedPct(item.avg_d2) + '</span>' +
            '<span class="num ' + (toNum(item.avg_d5) > 0 ? 'up' : toNum(item.avg_d5) < 0 ? 'down' : '') + '">' + lhbSignedPct(item.avg_d5) + '</span>' +
            '<span class="num lhbs-net ' + lhbNetClass(item.net_total) + '">' + fmtYi(item.net_total) + '</span>' +
            '<span class="num lhbs-last">' + esc(item.last_date ? String(item.last_date).slice(5) : '—') + '</span>' +
            '</div>';
        }).join('');
    }
    if (expandBtn) {
      const needExpand = list.length > 15;
      expandBtn.hidden = !needExpand;
      expandBtn.textContent = state.lhbStatsExpanded ? '收起 ▴' : '展开 30 条 ▾';
      expandBtn.onclick = function () {
        state.lhbStatsExpanded = !state.lhbStatsExpanded;
        renderLhbStats(stats);
      };
    }
    if (noteEl) {
      noteEl.textContent = '口径：只统计买入侧席位（跟买视角）· 次日胜率 = 次日涨幅 > 0 的比例 · 样本≥' + fmtInt(minSamples) +
        ' · 窗口近 ' + (windowDays != null ? fmtInt(windowDays) : '60') + ' 交易日 · 历史数据来自龙虎榜回补，存在样本量与风格漂移，仅供参考。';
    }
  }

  /* ============================================================
   * 23. v1.8：辨识度核心池 / 减法过滤
   * ============================================================ */
  const CORE_TIER_ORDER = ['龙头', '核心', '边缘', '杂毛', '未入池'];
  const CORE_TIER_CLASS = { '龙头': 'leader', '核心': 'core', '边缘': 'edge', '杂毛': 'junk', '未入池': 'none' };

  function coreTierClass(tier) {
    return 'tier-' + (CORE_TIER_CLASS[tier] || 'none');
  }

  function isCoreTier(tier) {
    return tier === '龙头' || tier === '核心';
  }

  // 涨停中核心只数：契约 v3.4 用 summary.zt_core（龙头+核心），缺字段时按 tier 兜底
  function ztCoreCount(ztList) {
    const d = state.data || {};
    const rf = d.review_flow || {};
    const cp = d.core_pool || {};
    const candidates = [toNum((rf.summary || {}).zt_core), toNum((cp.summary || {}).zt_core)];
    for (let i = 0; i < candidates.length; i += 1) {
      if (candidates[i] != null) return candidates[i];
    }
    return (Array.isArray(ztList) ? ztList : []).filter(function (row) {
      return row && row.core && isCoreTier(row.core.tier);
    }).length;
  }

  function coreScoreText(core) {
    const score = toNum(core && core.score);
    return score == null ? '—' : score.toFixed(1);
  }

  const CORE_SPECIAL_TAGS = ['冰点领涨', '弱市抗跌'];

  function corePoolProfiles() {
    const map = {};
    const cp = state.data && state.data.core_pool;
    if (!cp) return map;
    const add = function (item) {
      if (!item || !item.code || map[item.code]) return;
      map[item.code] = {
        resilience: toNum(item.resilience),
        weak_alpha: toNum(item.weak_alpha),
        reversal_lead: toNum(item.reversal_lead),
        tags: Array.isArray(item.tags) ? item.tags.filter(Boolean) : [],
        tier: item.tier || '',
        score: toNum(item.score),
        role: item.role || '',
        first_seal: item.first_seal || '',
        early_seal: item.early_seal === true ? true : (item.early_seal === false ? false : null),
        open_times: toNum(item.open_times),
        seal_quality: toNum(item.seal_quality),
        score_base: toNum(item.score_base),
        kawei_bonus: toNum(item.kawei_bonus),
        role_bonus: toNum(item.role_bonus)
      };
    };
    (Array.isArray(cp.market_core) ? cp.market_core : []).forEach(add);
    (Array.isArray(cp.themes) ? cp.themes : []).forEach(function (theme) {
      (Array.isArray(theme.core) ? theme.core : []).forEach(add);
    });
    return map;
  }

  function coreResilienceInfo(source) {
    const profile = source || {};
    const tags = Array.isArray(profile.tags) ? profile.tags : [];
    const weakAlpha = toNum(profile.weak_alpha);
    const reversalLead = toNum(profile.reversal_lead);
    return {
      resilience: toNum(profile.resilience),
      weakAlpha: weakAlpha,
      reversalLead: reversalLead,
      weakResist: tags.indexOf('弱市抗跌') >= 0 || (weakAlpha != null && weakAlpha > 0),
      reversalLeadTag: tags.indexOf('冰点领涨') >= 0 || (reversalLead != null && reversalLead > 0)
    };
  }

  function coreSpecialTags(tags) {
    const list = Array.isArray(tags) ? tags.filter(Boolean) : [];
    const special = [];
    CORE_SPECIAL_TAGS.forEach(function (tag) { if (list.indexOf(tag) >= 0) special.push(tag); });
    return {
      special: special,
      rest: list.filter(function (tag) { return CORE_SPECIAL_TAGS.indexOf(tag) < 0; })
    };
  }

  function coreSpecialTagHTML(tag) {
    const cls = tag === '冰点领涨' ? 'tag-reversal' : 'tag-weak';
    return '<span class="core-special-tag ' + cls + '">' + esc(tag) + '</span>';
  }

  const CORE_ROLE_CLASSES = {
    '空间高度': 'role-gold', '妖股': 'role-gold', '总龙': 'role-gold',
    '情绪风标': 'role-purple',
    '趋势龙头': 'role-blue', '趋势中军': 'role-blue',
    '分支老大': 'role-cyan',
    '权重核心': 'role-slate',
    '前排跟风': 'role-gray'
  };
  const CORE_ROLE_EXPLAIN = {
    '空间高度': '市场最高连板高度，情绪空间标尺',
    '总龙': '市场总龙头，人气与资金合力最强',
    '妖股': '独立妖股，弱市抱团与情绪极端载体',
    '情绪风标': '观察市场情绪与冷暖的风向标个股',
    '趋势龙头': '主升趋势中最具辨识度的龙头',
    '趋势中军': '趋势板块中承接资金的中军品种',
    '分支老大': '细分分支/支线题材的第一梯队龙头',
    '权重核心': '大市值权重的核心锚，稳指数与风险偏好',
    '前排跟风': '板块前排跟风票，弹性大但辨识度弱于龙头'
  };

  function coreRoleClass(role) {
    return CORE_ROLE_CLASSES[role] || 'role-gray';
  }

  // tier=杂毛 的前端兜底：不得显示 总龙 / 空间高度（以后端角色为准，此处仅防数据矛盾）
  function coreRoleDisplay(tier, role) {
    if (!role) return '';
    const t = String(tier || '').trim();
    if (t === '杂毛' && (role === '总龙' || role === '空间高度')) return '';
    return role;
  }

  function coreRoleBadgeHTML(role, extraClass) {
    if (!role) return '';
    const explain = CORE_ROLE_EXPLAIN[role] || '地位标签（启发式，辅助参考）';
    return '<span class="core-role-badge ' + coreRoleClass(role) + (extraClass ? ' ' + extraClass : '') + '" title="地位标签：' + esc(role) + ' —— ' + esc(explain) + '">' + esc(role) + '</span>';
  }

  function coreKaweiInfo(source, row) {
    const src = source || {};
    const base = row || {};
    const firstSeal = src.first_seal || base.first_seal || '';
    let earlySeal = src.early_seal;
    if (earlySeal == null) earlySeal = firstSeal ? String(firstSeal).slice(0, 5) <= '09:35' : null;
    const openTimes = src.open_times != null ? toNum(src.open_times) : toNum(base.open_times);
    let sealQuality = src.seal_quality != null ? toNum(src.seal_quality) : null;
    if (sealQuality == null) sealQuality = toNum(base.seal_ratio);
    return {
      firstSeal: firstSeal ? String(firstSeal).slice(0, 5) : '',
      earlySeal: earlySeal === true,
      openTimes: openTimes,
      sealQuality: sealQuality
    };
  }

  function coreKaweiText(source, row) {
    const info = coreKaweiInfo(source, row);
    const parts = ['卡位 ' + (info.firstSeal || '—')];
    if (info.firstSeal) parts.push(info.earlySeal ? '早封' : '非早封');
    if (info.openTimes != null) parts.push('开板' + fmtInt(info.openTimes));
    if (info.sealQuality != null) parts.push('封单质' + Number(info.sealQuality).toFixed(2));
    return parts.join(' · ');
  }

  function coreKaweiTitle(source, row) {
    const info = coreKaweiInfo(source, row);
    const bits = [];
    bits.push('首封 ' + (info.firstSeal || '—'));
    bits.push(info.earlySeal ? '早封（≤09:35）' : '非早封');
    if (info.openTimes != null) bits.push('开板 ' + fmtInt(info.openTimes) + ' 次');
    if (info.sealQuality != null) bits.push('封单质量 ' + Number(info.sealQuality).toFixed(3) + '（封单额/成交额口径）');
    const src = source || {};
    if (toNum(src.score_base) != null) bits.push('基础分 ' + toNum(src.score_base).toFixed(1));
    if (toNum(src.kawei_bonus) != null) bits.push('卡位加分 ' + toNum(src.kawei_bonus).toFixed(1));
    if (toNum(src.role_bonus) != null) bits.push('地位加分 ' + toNum(src.role_bonus).toFixed(1));
    return bits.join(' · ');
  }

  function coreResilienceTitle(source) {
    const info = coreResilienceInfo(source);
    const bits = [];
    if (info.resilience != null) bits.push('韧性 ' + info.resilience.toFixed(1));
    if (info.weakAlpha != null) bits.push('弱市α ' + (info.weakAlpha > 0 ? '+' : '') + info.weakAlpha.toFixed(2) + '%');
    if (info.reversalLead != null) bits.push('冰点领先 ' + (info.reversalLead > 0 ? '+' : '') + info.reversalLead.toFixed(2) + '%');
    return bits.join(' · ');
  }

  // 风险/筹码 chips：仅高信号（高风险公告 / 近期解禁 / 机构净卖 / 大额净卖），最多 2 个 +N
  function riskChipMaps() {
    const d = state.data || {};
    if (state._riskChipMaps && state._riskChipMaps.data === d) return state._riskChipMaps;
    const maps = { data: d, high: {}, unlock: {}, lhb: {} };
    const addHigh = function (code, risk) {
      if (!code || !risk || typeof risk !== 'object' || risk.level !== 'high') return;
      if (!maps.high[code]) maps.high[code] = { level: 'high', title: risk.title || '', tags: Array.isArray(risk.tags) ? risk.tags : [], date: risk.date || '' };
    };
    const addLhb = function (code, lhb) {
      if (!code || !lhb || typeof lhb !== 'object') return;
      if (!maps.lhb[code]) maps.lhb[code] = { net_amt: lhb.net_amt, inst_net: lhb.inst_net, youzi_net: lhb.youzi_net, tags: Array.isArray(lhb.tags) ? lhb.tags : [] };
    };
    const addUnlock = function (code, unlock) {
      if (!code || !unlock || typeof unlock !== 'object') return;
      if (!maps.unlock[code]) maps.unlock[code] = unlock;
    };
    ((d.zt_detail) || []).forEach(function (r) { if (r) { addHigh(r.code, r.risk); addLhb(r.code, r.lhb); } });
    ((d.core_pool && d.core_pool.market_core) || []).forEach(function (r) { if (r) { addHigh(r.code, r.risk); addLhb(r.code, r.lhb); addUnlock(r.code, r.unlock); } });
    ['breakout', 'second_wave', 'dip', 'resonance'].forEach(function (k) {
      (((d.signals || {})[k]) || []).forEach(function (r) { if (r) { addHigh(r.code, r.risk); addLhb(r.code, r.lhb); addUnlock(r.code, r.unlock); } });
    });
    (((d.lhb || {}).items) || []).forEach(function (r) { if (r) addLhb(r.code, r); });
    const marks = (d.risk && d.risk.unlock_marks) || {};
    Object.keys(marks).forEach(function (code) { if (!maps.unlock[code]) maps.unlock[code] = marks[code]; });
    (((d.risk || {}).unlock_watch) || []).forEach(function (r) { if (r) addUnlock(r.code, r); });
    state._riskChipMaps = maps;
    return maps;
  }

  function riskChipsFor(code, hints) {
    const ctx = riskChipMaps();
    const h = hints || {};
    const chips = [];
    const risk = (h.risk && typeof h.risk === 'object') ? h.risk : (code ? ctx.high[code] : null);
    if (risk && risk.level === 'high') {
      chips.push({ key: 'high', label: '高风险', title: '高风险公告' + (risk.title ? '：' + risk.title : '') + (risk.date ? ' · ' + risk.date : '') + (Array.isArray(risk.tags) && risk.tags.length ? ' · ' + risk.tags.join('·') : '') });
    }
    const unlock = (h.unlock && typeof h.unlock === 'object') ? h.unlock : (code ? ctx.unlock[code] : null);
    if (unlock) {
      const ratio = toNum(unlock.ratio);
      chips.push({
        key: 'unlock', label: '解禁',
        title: '近期解禁' + (unlock.date ? ' · ' + unlock.date : '') + (ratio != null ? ' · 占总股本 ' + (ratio * 100).toFixed(2) + '%' : '') +
          (toNum(unlock.shares_wan) != null ? ' · ' + fmtInt(unlock.shares_wan) + ' 万股' : '') + (unlock.past ? '（已过）' : '') + (unlock.in_watch ? ' · 关注池' : '')
      });
    }
    const lhb = (h.lhb && typeof h.lhb === 'object') ? h.lhb : (code ? ctx.lhb[code] : null);
    if (lhb) {
      const inst = toNum(lhb.inst_net);
      if (inst != null && inst <= -5000000) {
        chips.push({ key: 'inst', label: '机构净卖', title: '龙虎榜机构净卖 ' + fmtYi(inst) + (Array.isArray(lhb.tags) && lhb.tags.length ? ' · ' + lhb.tags.join('·') : '') });
      }
      const net = toNum(lhb.net_amt);
      if (net != null && net <= -50000000) {
        chips.push({ key: 'big', label: '大额净卖', title: '龙虎榜净卖 ' + fmtYi(net) + (Array.isArray(lhb.tags) && lhb.tags.length ? ' · ' + lhb.tags.join('·') : '') });
      }
    }
    return chips;
  }

  function riskChipsHTML(code, hints, opts) {
    const chips = riskChipsFor(code, hints);
    if (!chips.length) return '';
    const max = (opts && opts.max) || 2;
    const shown = chips.slice(0, max);
    const rest = chips.slice(max);
    return '<span class="risk-chips' + (opts && opts.cls ? ' ' + opts.cls : '') + '">' +
      shown.map(function (c) { return '<span class="risk-chip ' + c.key + '" title="' + esc(c.title) + '">' + esc(c.label) + '</span>'; }).join('') +
      (rest.length ? '<span class="risk-chip more" title="' + esc(rest.map(function (c) { return c.title; }).join('；')) + '">+' + rest.length + '</span>' : '') +
      '</span>';
  }

  function renderCorePool() {
    const panel = $('panel-core');
    if (!panel) return;
    const corePool = state.data && state.data.core_pool;
    const list = corePool && Array.isArray(corePool.market_core) ? corePool.market_core : [];
    if (!corePool || !list.length) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const summary = corePool.summary || {};
    const groupsDef = [
      { key: 'relay', label: '情绪接力核心' },
      { key: 'trend', label: '趋势容量中军' }
    ];
    const RELAY_ROLES = ['总龙', '空间高度', '分支老大', '情绪风标', '妖股'];
    const groupOf = function (item) {
      if (item && (item.group === 'relay' || item.group === 'trend')) return item.group;
      // 后端 group 缺失时的前端兜底：情绪角色或连板≥2 → relay，其余 trend
      if (item && (RELAY_ROLES.indexOf(item.role) >= 0 || (toNum(item.consecutive) || 0) >= 2)) return 'relay';
      return 'trend';
    };
    const grouped = { relay: [], trend: [] };
    list.forEach(function (item) { grouped[groupOf(item)].push(item); });
    const meta = $('core-meta');
    if (meta) {
      meta.textContent = '今日 ' + fmtInt(list.length) + ' 只 · 接力 ' + fmtInt(grouped.relay.length) + ' / 趋势 ' + fmtInt(grouped.trend.length) +
        ' · 过滤 ' + fmtInt(summary['杂毛']) + ' 只';
      meta.title = '今日 ' + fmtInt(list.length) + ' 只 · 涨停 ' + fmtInt(summary.zt) + ' / 强势 ' + fmtInt(summary.strong) +
        ' / 主线 ' + fmtInt(summary.mainline_themes) + ' 个 · 杂毛过滤 ' + fmtInt(summary['杂毛']) + ' 只';
    }
    const body = $('core-body');
    // 精简 3 行卡片：① 名称 + 角色 + 涨幅 ② 板数 · 成交额 · 题材 ③ 首封 · 开板 · 封单质 + 风险 chips
    // 辨识度/韧性/评分/标签等全部移入 title（hover 可看）
    const renderCard = function (item) {
      const tier = item.tier || '核心';
      const pct = toNum(item.pct_chg);
      const tags = Array.isArray(item.tags) ? item.tags.filter(Boolean) : [];
      const info = coreResilienceInfo(item);
      const special = coreSpecialTags(tags);
      const resTitle = coreResilienceTitle(item);
      const roleText = coreRoleDisplay(tier, item.role);
      const boards = toNum(item.consecutive);
      const amount = toNum(item.amount);
      const titleBits = [
        (item.name || '') + ' ' + (item.code || ''),
        '辨识度 ' + coreScoreText(item) + '（' + tier + '）',
        item.theme || '',
        item.status || '',
        boards != null && boards > 0 ? (boards + '板') : '',
        pct != null ? '涨幅 ' + fmtPct(pct) : '',
        amount != null ? '成交额 ' + Number(amount).toFixed(2) + '亿' : '',
        resTitle,
        roleText ? ('地位 ' + roleText + '（' + (CORE_ROLE_EXPLAIN[roleText] || '启发式') + '）') : '',
        coreKaweiTitle(item),
        tags.join('·')
      ].filter(Boolean).join(' · ');
      const metaBits = [];
      if (boards != null && boards > 0) metaBits.push('<span class="cc-boards" title="连板数">' + fmtInt(boards) + '板</span>');
      if (amount != null) metaBits.push('<span class="cc-amount" title="成交额">' + Number(amount).toFixed(2) + '亿</span>');
      if (item.theme) metaBits.push('<span class="cc-theme" title="主题材 ' + esc(item.theme) + '">' + esc(item.theme) + '</span>');
      const kaweiInfo = coreKaweiInfo(item);
      const infoText = '首封 ' + (kaweiInfo.firstSeal || '—') +
        ' · 开板 ' + (kaweiInfo.openTimes == null ? '—' : fmtInt(kaweiInfo.openTimes)) +
        ' · 封单质 ' + (kaweiInfo.sealQuality == null ? '—' : Number(kaweiInfo.sealQuality).toFixed(2));
      const chipsHTML = riskChipsHTML(item.code, { risk: item.risk, unlock: item.unlock, lhb: item.lhb }, { max: 2, cls: 'cc-risk-chips' });
      const roleHTML = roleText
        ? coreRoleBadgeHTML(roleText)
        : '<span class="cc-tier ' + coreTierClass(tier) + '">' + esc(tier) + '</span>';
      return '<button type="button" class="core-card" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" data-group="' + esc(groupOf(item)) + '" title="' + esc(titleBits) + '">' +
        '<span class="cc-top"><span class="cc-name">' + esc(item.name || '—') + '</span>' + roleHTML + chipsHTML +
        '<span class="cc-pct ' + (pct == null ? '' : pct > 0 ? 'up' : pct < 0 ? 'down' : '') + '">' + (pct == null ? '—' : fmtPct(pct)) + '</span></span>' +
        '<span class="cc-meta-line">' + metaBits.join('') + '</span>' +
        '<span class="cc-info-line"><span class="cc-kawei" title="' + esc(coreKaweiTitle(item)) + '">' + esc(infoText) + '</span></span>' +
        '</button>';
    };
    const expanded = state.coreGroupExpanded || {};
    if (body) {
      const LIMIT = 4;
      body.innerHTML = groupsDef.map(function (g) {
        const items = grouped[g.key] || [];
        const open = !!expanded[g.key];
        const visible = open ? items : items.slice(0, LIMIT);
        const more = items.length > LIMIT
          ? '<button type="button" class="cg-more" data-core-group="' + g.key + '">' + (open ? '收起（前 ' + LIMIT + ' 只）' : '展开全部 (' + items.length + ')') + '</button>'
          : '';
        return '<section class="core-group" data-group="' + g.key + '" aria-label="' + esc(g.label) + '">' +
          '<div class="cg-head"><span class="cg-title">' + esc(g.label) + '</span><span class="cg-count">' + fmtInt(items.length) + ' 只</span>' + more + '</div>' +
          (items.length
            ? '<div class="cg-grid">' + visible.map(renderCard).join('') + '</div>'
            : '<div class="cg-empty">该组暂无核心标的</div>') +
          '</section>';
      }).join('');
      Array.prototype.forEach.call(body.querySelectorAll('.core-card'), function (card) {
        card.addEventListener('click', function () { filterDetailByStock(card.dataset.code, card.dataset.name); });
      });
      Array.prototype.forEach.call(body.querySelectorAll('.cg-more'), function (btn) {
        btn.addEventListener('click', function (event) {
          event.stopPropagation();
          const key = btn.dataset.coreGroup || 'relay';
          state.coreGroupExpanded[key] = !state.coreGroupExpanded[key];
          renderCorePool();
        });
      });
    }
    const link = $('core-more-link');
    if (link) {
      link.onclick = function (event) {
        event.preventDefault();
        activatePage('themes', { noScroll: true });
        const fold = $('core-themes-fold');
        if (fold) {
          fold.open = true;
          if (fold.scrollIntoView) fold.scrollIntoView({ block: 'start' });
        }
      };
    }
  }

  function coreStockChipHTML(stock, profileMap, options) {
    const tier = stock.tier || '核心';
    const score = toNum(stock.score);
    const profile = (profileMap && profileMap[stock.code]) || stock;
    const role = coreRoleDisplay(tier, (profile && profile.role) || stock.role || '');
    const origin = (options && options.showOrigin && stock.origin_theme) ? stock.origin_theme : '';
    const info = coreResilienceInfo(profile);
    const special = coreSpecialTags(Array.isArray(profile.tags) && profile.tags.length ? profile.tags : stock.tags);
    const tags = Array.isArray(stock.tags) ? stock.tags.filter(Boolean) : [];
    const metaBits = [];
    if (toNum(stock.consecutive) != null && toNum(stock.consecutive) > 0) metaBits.push(stock.consecutive + '板');
    else if (stock.status) metaBits.push(stock.status);
    if (toNum(stock.amount) != null) metaBits.push(Number(stock.amount).toFixed(2) + '亿');
    if (toNum(stock.pct_chg) != null) metaBits.push(fmtPct(stock.pct_chg));
    const resTitle = coreResilienceTitle(profile);
    const titleBits = [stock.name || '', stock.code || '', tier, '辨识度 ' + coreScoreText(stock), role, origin ? ('来源题材 ' + origin) : '', resTitle].concat(metaBits).concat(tags).filter(Boolean).join(' · ');
    return '<button type="button" class="core-stock-chip" data-code="' + esc(stock.code || '') + '" data-name="' + esc(stock.name || '') + '" title="' + esc(titleBits) + '">' +
      '<span class="csc-name">' + esc(stock.name || '—') + '</span>' +
      (origin ? '<span class="csc-origin" title="来源题材（按涨停原因归位）">← ' + esc(origin) + '</span>' : '') +
      '<span class="csc-tier ' + coreTierClass(tier) + '">' + esc(tier) + '</span>' +
      (role ? '<span class="csc-role ' + coreRoleClass(role) + '">' + esc(role) + '</span>' : '') +
      '<span class="csc-score">' + (score == null ? '—' : score.toFixed(1)) + '</span>' +
      '<span class="csc-meta">' + esc(metaBits.join(' · ')) + '</span>' +
      (info.resilience != null ? '<span class="csc-res" title="' + esc(resTitle) + '">韧 ' + info.resilience.toFixed(1) + '</span>' : '') +
      special.special.map(coreSpecialTagHTML).join('') +
      (special.rest.length ? '<span class="csc-tags">' + esc(special.rest.slice(0, 1).join('·')) + '</span>' : '') +
      '</button>';
  }

  function coreEdgeChipsHTML(rows) {
    return rows.map(function (row) {
      const tier = (row.core && row.core.tier) || '边缘';
      return '<span class="core-edge-chip ' + coreTierClass(tier) + '" title="' + esc((row.name || '') + ' · ' + tier + ' · 辨识度 ' + coreScoreText(row.core)) + '">' +
        esc(row.name || row.code || '—') + '<small>' + esc(tier) + '</small></span>';
    }).join('');
  }

  function renderCoreThemes() {
    const fold = $('core-themes-fold');
    const body = $('core-themes-body');
    const meta = $('core-themes-meta');
    if (!fold || !body) return;
    const corePool = state.data && state.data.core_pool;
    const themes = corePool && Array.isArray(corePool.themes) ? corePool.themes : [];
    const groups = corePool && Array.isArray(corePool.family_groups) ? corePool.family_groups : [];
    if (!corePool || (!themes.length && !groups.length)) {
      fold.hidden = true;
      return;
    }
    fold.hidden = false;
    const hasFamily = groups.length > 0;
    let view = state.coreThemesView === 'theme' ? 'theme' : 'family';
    if (!hasFamily) view = 'theme';
    state.coreThemesView = view;
    const switchEl = $('core-view-switch');
    if (switchEl) {
      Array.prototype.forEach.call(switchEl.querySelectorAll('.core-view-btn'), function (btn) {
        const btnView = btn.dataset.view === 'theme' ? 'theme' : 'family';
        const active = btnView === view;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
        btn.disabled = btnView === 'family' && !hasFamily;
        btn.hidden = btnView === 'family' && !hasFamily;
      });
    }
    const hintEl = $('core-view-hint');
    if (hintEl) {
      hintEl.textContent = view === 'family'
        ? '按题材族合并、核心股去重，并标注来源题材（origin_theme）'
        : '按题材细分展示（原视图），可切换回按族合并';
    }
    if (view === 'theme' || !hasFamily) {
      renderCoreThemesByTheme(corePool, themes, body, meta);
      return;
    }
    renderCoreFamilyGroups(corePool, groups, body, meta);
  }

  function renderCoreFamilyGroups(corePool, groups, body, meta) {
    const zt = Array.isArray(state.data.zt_detail) ? state.data.zt_detail : [];
    const profileMap = corePoolProfiles();
    const totalCore = groups.reduce(function (n, group) { return n + (Array.isArray(group.core) ? group.core.length : 0); }, 0);
    const edgeTotal = groups.reduce(function (n, group) { return n + (toNum(group.edge_count) || 0); }, 0);
    const junkTotal = groups.reduce(function (n, group) { return n + (toNum(group.junk_count) || 0); }, 0);
    if (meta) meta.textContent = groups.length + ' 个题材族 · 合并核心 ' + fmtInt(totalCore) + ' 只 · 过滤边缘 ' + fmtInt(edgeTotal) + ' / 杂毛 ' + fmtInt(junkTotal);
    body.innerHTML = groups.map(function (group) {
      const themes = Array.isArray(group.themes) ? group.themes : [];
      const coreList = Array.isArray(group.core) ? group.core : [];
      const memberNames = themes.map(function (theme) { return theme.name; });
      const themeChips = themes.map(function (theme) {
        return '<span class="cfg-theme-chip" title="' + esc((theme.name || '') + ' · 涨停 ' + fmtInt(theme.limit_up_num) + ' 家 · ' + fmtInt(theme.days) + ' 天') + '">' +
          '<b>' + esc(theme.name || '—') + '</b><span>' + fmtInt(theme.limit_up_num) + ' 家 · ' + esc(theme.high || '—') + '</span></span>';
      }).join('');
      const edgeRows = zt.filter(function (row) {
        return row && row.core && memberNames.indexOf(row.theme) >= 0 && row.core.tier === '边缘';
      });
      const junkRows = zt.filter(function (row) {
        return row && row.core && memberNames.indexOf(row.theme) >= 0 && row.core.tier === '杂毛';
      });
      const edgeCount = toNum(group.edge_count) != null ? toNum(group.edge_count) : edgeRows.length;
      const junkCount = toNum(group.junk_count) != null ? toNum(group.junk_count) : junkRows.length;
      const edgeHTML = (edgeRows.length + junkRows.length)
        ? '<details class="theme-edge-fold"><summary>另有 ' + fmtInt(edgeCount) + ' 只边缘 / ' + fmtInt(junkCount) + ' 只杂毛（点击展开）</summary>' +
          '<div class="theme-edge-list">' + coreEdgeChipsHTML(edgeRows) + coreEdgeChipsHTML(junkRows) + '</div></details>'
        : '<div class="theme-edge-note">另有 ' + fmtInt(edgeCount) + ' 只边缘 / ' + fmtInt(junkCount) + ' 只杂毛（已折叠）</div>';
      const reassigned = Array.isArray(group.reassigned) ? group.reassigned : [];
      const reassignedHTML = reassigned.length
        ? '<div class="cfg-reassigned"><span class="cfg-ra-label">归位个股 ' + reassigned.length + '</span>' +
          reassigned.map(function (item) {
            const raTier = item.tier || '核心';
            const titleBits = [
              item.name || '',
              (item.from_theme || '—') + ' → ' + (item.to_theme || '—'),
              '原因 ' + (item.reason || '—'),
              toNum(item.pct_chg) != null ? '涨幅 ' + fmtPct(item.pct_chg) : '',
              toNum(item.amount) != null ? '成交额 ' + Number(item.amount).toFixed(2) + '亿' : '',
              item.role || ''
            ].filter(Boolean).join(' · ');
            return '<span class="cfg-ra-chip" title="' + esc(titleBits) + '">' +
              '<b>' + esc(item.name || '—') + '</b>' +
              '<span class="cfg-ra-to">→ ' + esc(item.to_theme || '—') + '</span>' +
              '<span class="cfg-ra-tier ' + coreTierClass(raTier) + '">' + esc(raTier) + '</span>' +
              '</span>';
          }).join('') +
          '</div>'
        : '';
      return '<div class="core-family-group" data-family="' + esc(group.family || '') + '">' +
        '<div class="cfg-head"><span class="cfg-name">' + esc(group.family || '—') + '</span>' +
        '<span class="cfg-rank">#' + fmtInt(group.rank) + '</span>' +
        '<span class="cfg-summary">领涨 ' + esc(group.leader_theme || '—') + ' ' + fmtInt(group.limit_up_num) + ' 家 · 最高 ' + esc(group.high || '—') +
        ' · 活跃 ' + fmtInt(group.days) + ' 天 · 核心 ' + coreList.length + ' / 边缘 ' + fmtInt(edgeCount) + ' / 杂毛 ' + fmtInt(junkCount) + '</span></div>' +
        '<div class="cfg-themes">' + themeChips + '</div>' +
        '<div class="cfg-core">' + (coreList.length
          ? coreList.map(function (stock) { return coreStockChipHTML(stock, profileMap, { showOrigin: true }); }).join('')
          : '<span class="theme-edge-note">该族无核心股</span>') + '</div>' +
        reassignedHTML +
        edgeHTML +
        '</div>';
    }).join('');
    Array.prototype.forEach.call(body.querySelectorAll('.core-stock-chip'), function (chip) {
      chip.addEventListener('click', function () { filterDetailByStock(chip.dataset.code, chip.dataset.name); });
    });
  }

  function renderCoreThemesByTheme(corePool, themes, body, meta) {
    const zt = Array.isArray(state.data.zt_detail) ? state.data.zt_detail : [];
    const mainNames = {};
    themes.forEach(function (theme) { mainNames[theme.name] = true; });
    const totalCore = themes.reduce(function (n, theme) { return n + (Array.isArray(theme.core) ? theme.core.length : 0); }, 0);
    const edgeTotal = themes.reduce(function (n, theme) { return n + (toNum(theme.edge_count) || 0); }, 0);
    const junkTotal = themes.reduce(function (n, theme) { return n + (toNum(theme.junk_count) || 0); }, 0);
    if (meta) meta.textContent = themes.length + ' 个主线题材 · 核心 ' + totalCore + ' 只 · 过滤边缘 ' + fmtInt(edgeTotal) + ' / 杂毛 ' + fmtInt(junkTotal);
    const profileMap = corePoolProfiles();
    body.innerHTML = themes.map(function (theme) {
      const coreList = Array.isArray(theme.core) ? theme.core : [];
      const edgeRows = zt.filter(function (row) {
        return row && row.core && row.theme === theme.name && row.core.tier === '边缘';
      });
      const junkRows = zt.filter(function (row) {
        return row && row.core && row.theme === theme.name && row.core.tier === '杂毛';
      });
      const edgeCount = toNum(theme.edge_count) != null ? toNum(theme.edge_count) : edgeRows.length;
      const junkCount = toNum(theme.junk_count) != null ? toNum(theme.junk_count) : junkRows.length;
      const edgeHTML = (edgeRows.length + junkRows.length)
        ? '<details class="theme-edge-fold"><summary>另有 ' + fmtInt(edgeCount) + ' 只边缘 / ' + fmtInt(junkCount) + ' 只杂毛（点击展开）</summary>' +
          '<div class="theme-edge-list">' + coreEdgeChipsHTML(edgeRows) + coreEdgeChipsHTML(junkRows) + '</div></details>'
        : '<div class="theme-edge-note">另有 ' + fmtInt(edgeCount) + ' 只边缘 / ' + fmtInt(junkCount) + ' 只杂毛（已折叠）</div>';
      return '<div class="core-theme-group">' +
        '<div class="ctg-head"><span class="ctg-name">' + esc(theme.name) + '</span>' +
        '<span class="ctg-rank">#' + fmtInt(theme.rank) + '</span>' +
        '<span class="ctg-meta">涨停 ' + fmtInt(theme.limit_up_num) + ' · 最高 ' + esc(theme.high || '—') +
        ' · 活跃 ' + fmtInt(theme.days) + ' 天</span></div>' +
        '<div class="ctg-core">' + (coreList.length ? coreList.map(function (stock) { return coreStockChipHTML(stock, profileMap); }).join('') : '<span class="theme-edge-note">该题材无核心股</span>') + '</div>' +
        edgeHTML +
        '</div>';
    }).join('');
    const mainlineNames = themes.map(function (theme) { return theme.name; });
    const nonMainRows = zt.filter(function (row) {
      if (!row || !row.core) return false;
      if (mainlineNames.indexOf(row.theme) >= 0) return false;
      return row.core.tier === '边缘' || row.core.tier === '杂毛' || row.core.tier === '未入池';
    });
    const nonMain = corePool.non_mainline || {};
    body.innerHTML += '<details class="core-nonmain-fold"><summary>非主线题材 ' + fmtInt(nonMain.themes) + ' 个 / ' +
      fmtInt(nonMain.stocks != null ? nonMain.stocks : nonMainRows.length) + ' 只个股（默认折叠）</summary>' +
      '<div class="theme-edge-list">' + (nonMainRows.length ? coreEdgeChipsHTML(nonMainRows) : '<span class="theme-edge-note">非主线个股已过滤</span>') + '</div></details>';
    Array.prototype.forEach.call(body.querySelectorAll('.core-stock-chip'), function (chip) {
      chip.addEventListener('click', function () { filterDetailByStock(chip.dataset.code, chip.dataset.name); });
    });
  }

  function renderBrokenPool() {
    const panel = $('panel-broken');
    const body = $('broken-body');
    const meta = $('broken-meta');
    if (!panel || !body) return;
    const corePool = state.data && state.data.core_pool;
    const list = corePool && Array.isArray(corePool.broken_pool) ? corePool.broken_pool : [];
    if (!list.length) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    if (meta) meta.textContent = list.length + ' 只 · 良性断板观察';
    body.innerHTML = list.map(function (item) {
      const pct = toNum(item.today_pct);
      const ratio = toNum(item.amount_ratio);
      const hold = item.hold_support === true;
      const tag = item.tag || (hold ? '良性断板' : '断板观察');
      const titleBits = [item.name || '', item.code || '', '昨日 ' + fmtInt(item.prev_consecutive) + ' 连板',
        '今日 ' + (pct == null ? '—' : fmtPct(pct)), '量比 ' + (ratio == null ? '—' : ratio.toFixed(2)),
        hold ? '守住支撑' : '跌破支撑', tag].filter(Boolean).join(' · ');
      return '<div class="broken-row" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '" title="' + esc(titleBits) + '">' +
        '<button type="button" class="broken-stock" data-code="' + esc(item.code || '') + '" data-name="' + esc(item.name || '') + '">' + esc(item.name || '—') + '<small>' + esc(item.code || '') + '</small></button>' +
        '<span class="broken-prev">昨' + fmtInt(item.prev_consecutive) + '板</span>' +
        '<span class="broken-pct ' + (pct == null ? '' : pct > 0 ? 'up' : pct < 0 ? 'down' : '') + '">' + (pct == null ? '—' : fmtPct(pct)) + '</span>' +
        '<span class="broken-ratio">量比 ' + (ratio == null ? '—' : ratio.toFixed(2)) + '</span>' +
        '<span class="broken-hold ' + (hold ? 'ok' : 'bad') + '">' + (hold ? '守支撑' : '破支撑') + '</span>' +
        '<span class="broken-tag">' + esc(tag) + '</span>' +
        '</div>';
    }).join('');
    Array.prototype.forEach.call(body.querySelectorAll('.broken-stock'), function (btn) {
      btn.addEventListener('click', function () { filterDetailByStock(btn.dataset.code, btn.dataset.name); });
    });
  }

  /* ---------- 信号页：只看核心 ---------- */
  function hasSignalCore(signals) {
    return SIGNAL_TABS.some(function (tab) {
      const list = Array.isArray(signals && signals[tab.key]) ? signals[tab.key] : [];
      return list.some(function (item) { return item && item.core_tier; });
    });
  }

  function visibleSignals(signals) {
    const source = signals || {};
    if (!state.signalsCoreOnly || !hasSignalCore(source)) return source;
    const out = {};
    SIGNAL_TABS.forEach(function (tab) {
      const list = Array.isArray(source[tab.key]) ? source[tab.key] : [];
      out[tab.key] = list.filter(function (item) { return item && isCoreTier(item.core_tier); });
    });
    return out;
  }

  /* ============================================================
   * 24. v3.2：每日复盘流程（8 步）
   * ============================================================ */
  function reviewYi(value) {
    const num = toNum(value);
    if (num == null) return '—';
    const abs = Math.abs(num);
    if (abs >= 10000) return (num / 10000).toFixed(2) + '万亿';
    return fmtInt(num) + '亿';
  }

  function reviewSignedYi(value) {
    const num = toNum(value);
    if (num == null) return '—';
    const text = Math.abs(num) >= 10000 ? (Math.abs(num) / 10000).toFixed(2) + '万亿' : Math.abs(num).toFixed(1) + '亿';
    return (num > 0 ? '+' : num < 0 ? '-' : '') + text;
  }

  function reviewRatioText(ratio) {
    const num = toNum(ratio);
    if (num == null) return '—';
    return (num >= 1 ? '+' : '') + ((num - 1) * 100).toFixed(0) + '%';
  }

  function reviewPctText(value) {
    const num = toNum(value);
    if (num == null) return '—';
    return (num > 0 ? '+' : '') + num.toFixed(2) + '%';
  }

  function reviewCardHTML(num, title, conclusion, badgeClass, bodyHTML) {
    return '<section class="review-card" data-step="' + num + '">' +
      '<header class="review-card-head">' +
      '<span class="review-num">' + num + '</span>' +
      '<h3>' + title + '</h3>' +
      (conclusion ? '<span class="review-badge ' + (badgeClass || '') + '">' + esc(conclusion) + '</span>' : '') +
      '</header>' +
      '<div class="review-card-body">' + bodyHTML + '</div>' +
      '</section>';
  }

  function reviewZoneClass(code) {
    if (code === '过热') return 'zone-hot';
    if (code === '繁荣') return 'zone-boom';
    if (code === '混沌') return 'zone-chaos';
    if (code === '枯竭') return 'zone-dry';
    return '';
  }

  /* ============================================================
   * 趋势图（task-42）：复盘 情绪周期/接力质量/量能 + 题材族水温
   * 数据来自 data.trends（缺字段时整卡隐藏；ECharts 不可用时降级文案）
   * ============================================================ */
  const TREND_TABS = [
    { key: 'sentiment', label: '情绪周期' },
    { key: 'relay', label: '接力质量' },
    { key: 'volume', label: '量能' }
  ];
  const TREND_STAGE_LABELS = { freeze: '冰点', start: '启动', ferment: '发酵', climax: '高潮', diverge: '分化', ebb: '退潮' };
  const TREND_RANGE_OPTIONS = [20, 60, 120];
  const TREND_PALETTE = ['#f2495c', '#3b9cff', '#f5b042', '#22c55e', '#a78bfa', '#22d3ee', '#fb923c', '#94a3b8'];

  function trendRows() {
    const tr = (state.data && state.data.trends) || {};
    return Array.isArray(tr.sentiment) ? tr.sentiment : [];
  }
  function trendDateShort(value) { return String(value || '').slice(5); }
  function trendStageName(code) { return TREND_STAGE_LABELS[code] || (code == null ? '—' : String(code)); }
  function trendPctText(value) { const n = toNum(value); return n == null ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function trendRateText(value) { const n = toNum(value); return n == null ? '—' : (n * 100).toFixed(1) + '%'; }
  function trendYi(value) { const n = toNum(value); return n == null ? '—' : n.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) + ' 亿'; }
  function trendPromoteText(p) {
    if (!p || typeof p !== 'object' || toNum(p.total) == null) return '—';
    return fmtInt(p.success) + '/' + fmtInt(p.total) + (toNum(p.rate) == null ? '' : '（' + (toNum(p.rate) * 100).toFixed(1) + '%）');
  }
  function trendDot(color) {
    return '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + color + ';margin-right:5px;vertical-align:1px"></span>';
  }
  function reviewTrendsIsOpen() {
    // 默认展开；仅当用户收起（记忆为 true）时折叠
    return !(state.v4Collapsed && state.v4Collapsed['panel:panel-review-trends'] === true);
  }
  function reviewTrendsCardHTML() {
    const tab = state.reviewTrendTab || 'sentiment';
    const range = Number(state.reviewTrendRange) || 60;
    const tabs = TREND_TABS.map(function (t) {
      return '<button type="button" class="trend-tab' + (t.key === tab ? ' active' : '') + '" data-trend-tab="' + t.key + '" role="tab" aria-selected="' + (t.key === tab) + '">' + t.label + '</button>';
    }).join('');
    const ranges = TREND_RANGE_OPTIONS.map(function (n) {
      return '<button type="button" class="trend-range-btn' + (n === range ? ' active' : '') + '" data-trend-range="' + n + '" aria-pressed="' + (n === range) + '">' + n + '日</button>';
    }).join('');
    return '<section class="panel review-trends' + (reviewTrendsIsOpen() ? '' : ' v4-collapsed') + '" id="panel-review-trends" aria-label="情绪与量能趋势">' +
      '<header class="panel-head"><h2>情绪与量能趋势</h2>' +
      '<div class="trend-tabs" id="review-trend-tabs" role="tablist" aria-label="趋势指标">' + tabs + '</div>' +
      '<div class="trend-range" id="review-trend-range" role="group" aria-label="区间">' + ranges + '</div>' +
      '<span class="panel-meta" id="review-trend-meta">--</span></header>' +
      '<div class="panel-body">' +
      '<div class="review-trend-chart" id="review-trend-chart" role="img" aria-label="情绪与量能趋势图"></div>' +
      '<div class="trend-fallback" id="review-trend-fallback" hidden></div>' +
      '<p class="trend-note" id="review-trend-note">数据来自 metrics_daily 全量历史（升序，不截断）；红涨绿跌；缺值跳过；区间仅影响当前图；Tab / 区间在本次会话内记忆。</p>' +
      '</div></section>';
  }
  function trimmedTrendRows() {
    const rows = trendRows();
    const range = TREND_RANGE_OPTIONS.indexOf(Number(state.reviewTrendRange)) >= 0 ? Number(state.reviewTrendRange) : 60;
    return rows.slice(-Math.min(range, rows.length));
  }
  function updateReviewTrendsButtons() {
    const panel = $('panel-review-trends');
    if (!panel) return;
    const tab = state.reviewTrendTab || 'sentiment';
    const range = Number(state.reviewTrendRange) || 60;
    Array.prototype.forEach.call(panel.querySelectorAll('[data-trend-tab]'), function (btn) {
      const active = btn.dataset.trendTab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-trend-range]'), function (btn) {
      const active = Number(btn.dataset.trendRange) === range;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
  function updateReviewTrendsMeta(rows) {
    const meta = $('review-trend-meta');
    if (!meta) return;
    const tab = TREND_TABS.find(function (t) { return t.key === (state.reviewTrendTab || 'sentiment'); }) || TREND_TABS[0];
    meta.textContent = tab.label + ' · 近 ' + rows.length + ' 个交易日' +
      (rows.length ? '（' + rows[0].date + ' ~ ' + rows[rows.length - 1].date + '）' : '');
  }
  function bindReviewTrendControls() {
    const panel = $('panel-review-trends');
    if (!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll('[data-trend-tab]'), function (btn) {
      btn.addEventListener('click', function () {
        const next = btn.dataset.trendTab || 'sentiment';
        if (next === state.reviewTrendTab) return;
        state.reviewTrendTab = next;
        refreshReviewTrends();
      });
    });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-trend-range]'), function (btn) {
      btn.addEventListener('click', function () {
        const next = Number(btn.dataset.trendRange) || 60;
        if (next === Number(state.reviewTrendRange)) return;
        state.reviewTrendRange = next;
        refreshReviewTrends();
      });
    });
  }
  function refreshReviewTrends() {
    updateReviewTrendsButtons();
    const rows = trimmedTrendRows();
    updateReviewTrendsMeta(rows);
    initReviewTrendsChart();
  }
  function initReviewTrendsChart() {
    const panel = $('panel-review-trends');
    const el = $('review-trend-chart');
    if (!panel || !el) return;
    if (panel.classList.contains('v4-collapsed')) return;
    if (el.offsetParent === null || el.clientWidth < 30) {
      // 展开瞬间布局未完成时自动重试一次（避免偶发空白）
      if (!state._reviewTrendRetry && state.activePage === 'review') {
        state._reviewTrendRetry = true;
        setTimeout(function () { state._reviewTrendRetry = false; initReviewTrendsChart(); }, 260);
      }
      return;
    }
    const rows = trimmedTrendRows();
    if (!rows.length) return;
    updateReviewTrendsMeta(rows);
    const fb = $('review-trend-fallback');
    if (typeof echarts === 'undefined') {
      if (fb) { fb.hidden = false; fb.textContent = '图表库未加载，暂无法绘制趋势图（数据已就绪）。'; }
      el.style.display = 'none';
      return;
    }
    if (fb) fb.hidden = true;
    el.style.display = '';
    try {
      const option = reviewTrendsOption(rows);
      if (state.reviewTrendsChart && !el.querySelector('canvas')) {
        try { state.reviewTrendsChart.dispose(); } catch (e) { /* ignore */ }
        state.reviewTrendsChart = null;
      }
      if (state.reviewTrendsChart) {
        state.reviewTrendsChart.setOption(option, true);
        state.reviewTrendsChart.resize();
      } else {
        state.reviewTrendsChart = echarts.init(el);
        state.reviewTrendsChart.setOption(option, true);
      }
    } catch (err) {
      if (fb) { fb.hidden = false; fb.textContent = '趋势图渲染失败，已降级为数据说明。'; }
      el.style.display = 'none';
      if (state.reviewTrendsChart) { try { state.reviewTrendsChart.dispose(); } catch (e) { /* ignore */ } state.reviewTrendsChart = null; }
    }
  }
  function reviewTrendsOption(rows) {
    const tab = state.reviewTrendTab || 'sentiment';
    const dates = rows.map(function (r) { return trendDateShort(r.date); });
    const textColor = '#9fb2c6';
    const axisColor = '#7f93a8';
    const catAxis = function (boundaryGap) {
      return {
        type: 'category', data: dates, boundaryGap: boundaryGap,
        axisLine: { lineStyle: { color: '#2a3b4f' } }, axisTick: { show: false },
        axisLabel: { color: textColor, fontSize: 9, hideOverlap: true }
      };
    };
    const valAxis = function (name, extra) {
      return Object.assign({
        type: 'value', name: name,
        nameTextStyle: { color: axisColor, fontSize: 9 },
        axisLabel: { color: axisColor, fontSize: 9 },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } }
      }, extra || {});
    };
    const baseTooltip = {
      trigger: 'axis', confine: true,
      backgroundColor: 'rgba(12,20,30,0.96)', borderColor: '#26384b',
      textStyle: { color: '#e7eef8', fontSize: 11 }
    };
    const baseLegend = { top: 0, right: 4, itemWidth: 10, itemHeight: 6, textStyle: { color: textColor, fontSize: 10 } };
    const rowAt = function (params) {
      const idx = params && params[0] ? params[0].dataIndex : -1;
      return { idx: idx, r: rows[idx] || {} };
    };
    if (tab === 'relay') {
      return {
        animationDuration: 320,
        grid: { left: 48, right: 52, top: 34, bottom: 26 },
        legend: Object.assign({}, baseLegend, { data: ['昨日涨停溢价', '红盘率', '1进2晋级率'] }),
        tooltip: Object.assign({}, baseTooltip, {
          formatter: function (params) {
            const at = rowAt(params); const r = at.r;
            return '<b>' + esc(r.date || '') + '</b>' +
              '<div>' + trendDot('#f5b042') + '昨日涨停溢价 ' + trendPctText(r.prev_zt_avg_pct) + '</div>' +
              '<div>' + trendDot('#3b9cff') + '红盘率 ' + trendRateText(r.prev_zt_red_rate) + '</div>' +
              '<div>' + trendDot('#f2495c') + '1进2晋级率 ' + trendPromoteText(r.promote_1to2) + '</div>' +
              '<div>' + trendDot('#94a3b8') + '2进3 ' + trendPromoteText(r.promote_2to3) + ' · 3进4 ' + trendPromoteText(r.promote_3to4) + '</div>' +
              '<div>' + trendDot('#f5b042') + '炸板率 ' + (toNum(r.blown_rate) == null ? '—' : (toNum(r.blown_rate) * 100).toFixed(1) + '%') + '</div>';
          }
        }),
        xAxis: catAxis(false),
        yAxis: [
          valAxis('溢价%'),
          valAxis('%', { min: 0, max: 100, axisLabel: { color: axisColor, fontSize: 9, formatter: '{value}%' }, splitLine: { show: false } })
        ],
        series: [
          { name: '昨日涨停溢价', type: 'line', yAxisIndex: 0, data: rows.map(function (r) { return toNum(r.prev_zt_avg_pct); }), symbol: 'circle', symbolSize: 4, showSymbol: false, connectNulls: false, lineStyle: { width: 2, color: '#f5b042' }, itemStyle: { color: '#f5b042' } },
          { name: '红盘率', type: 'line', yAxisIndex: 1, data: rows.map(function (r) { const n = toNum(r.prev_zt_red_rate); return n == null ? null : +(n * 100).toFixed(1); }), symbol: 'circle', symbolSize: 4, showSymbol: false, connectNulls: false, lineStyle: { width: 2, color: '#3b9cff' }, itemStyle: { color: '#3b9cff' } },
          { name: '1进2晋级率', type: 'line', yAxisIndex: 1, data: rows.map(function (r) { const p = r.promote_1to2; const n = p ? toNum(p.rate) : null; return n == null ? null : +(n * 100).toFixed(1); }), symbol: 'circle', symbolSize: 4, showSymbol: false, connectNulls: false, lineStyle: { width: 2, color: '#f2495c' }, itemStyle: { color: '#f2495c' } }
        ]
      };
    }
    if (tab === 'volume') {
      return {
        animationDuration: 320,
        grid: { left: 56, right: 16, top: 34, bottom: 26 },
        legend: Object.assign({}, baseLegend, { data: ['成交额', '5日均', '20日均'] }),
        tooltip: Object.assign({}, baseTooltip, {
          formatter: function (params) {
            const at = rowAt(params); const r = at.r;
            return '<b>' + esc(r.date || '') + '</b>' +
              '<div>' + trendDot('#3b9cff') + '成交额 ' + trendYi(r.amount_yi) + '</div>' +
              '<div>' + trendDot('#f5b042') + '5日均 ' + trendYi(r.amount_avg5_yi) + '</div>' +
              '<div>' + trendDot('#a78bfa') + '20日均 ' + trendYi(r.amount_avg20_yi) + '</div>';
          }
        }),
        xAxis: catAxis(true),
        yAxis: [valAxis('成交额(亿)', { axisLabel: { color: axisColor, fontSize: 9, formatter: function (v) { return v >= 10000 ? (v / 10000).toFixed(1) + '万' : String(v); } } })],
        series: [
          {
            name: '成交额', type: 'bar', data: rows.map(function (r) { return toNum(r.amount_yi); }), barMaxWidth: 10,
            itemStyle: { color: 'rgba(59,156,255,0.55)', borderRadius: [2, 2, 0, 0] },
            markLine: {
              silent: true, symbol: 'none',
              lineStyle: { color: 'rgba(245,176,66,0.38)', type: 'dashed' },
              label: { color: '#8fa3b8', fontSize: 9, formatter: '{b}', position: 'insideEndTop', backgroundColor: 'rgba(12,20,30,0.65)', padding: [1, 3] },
              data: [
                { yAxis: 11000, name: '1.1万亿', label: { color: '#8fa3b8', fontSize: 9, formatter: '{b}', position: 'insideEndTop', backgroundColor: 'rgba(12,20,30,0.65)', padding: [1, 3] } },
                { yAxis: 12000, name: '1.2万亿', label: { color: '#8fa3b8', fontSize: 9, formatter: '{b}', position: 'insideStartTop', backgroundColor: 'rgba(12,20,30,0.65)', padding: [1, 3] } }
              ]
            }
          },
          { name: '5日均', type: 'line', data: rows.map(function (r) { return toNum(r.amount_avg5_yi); }), symbol: 'none', connectNulls: false, smooth: true, lineStyle: { width: 2, color: '#f5b042' }, itemStyle: { color: '#f5b042' } },
          { name: '20日均', type: 'line', data: rows.map(function (r) { return toNum(r.amount_avg20_yi); }), symbol: 'none', connectNulls: false, smooth: true, lineStyle: { width: 2, color: '#a78bfa' }, itemStyle: { color: '#a78bfa' } }
        ]
      };
    }
    return {
      animationDuration: 320,
      grid: { left: 48, right: 52, top: 34, bottom: 26 },
      legend: Object.assign({}, baseLegend, { data: ['涨停', '跌停', '最高连板'] }),
      tooltip: Object.assign({}, baseTooltip, {
        formatter: function (params) {
          const at = rowAt(params); const r = at.r;
          return '<b>' + esc(r.date || '') + '</b>' +
            '<div>' + trendDot('#94a3b8') + '节点 ' + esc(trendStageName(r.stage)) + '</div>' +
            '<div>' + trendDot('#f2495c') + '涨停 ' + fmtInt(r.zt) + ' 家　' + trendDot('#22c55e') + '跌停 ' + fmtInt(r.dt) + ' 家</div>' +
            '<div>' + trendDot('#f5b042') + '最高连板 ' + (toNum(r.max_consecutive) == null ? '—' : fmtInt(r.max_consecutive) + ' 板') + '</div>' +
            '<div>炸板率 ' + (toNum(r.blown_rate) == null ? '—' : (toNum(r.blown_rate) * 100).toFixed(1) + '%') + ' · 中位涨幅 ' + trendPctText(r.median_pct) + '</div>' +
            '<div>成交额 ' + trendYi(r.amount_yi) + ' · 昨日涨停溢价 ' + trendPctText(r.prev_zt_avg_pct) + ' · 红盘率 ' + trendRateText(r.prev_zt_red_rate) + '</div>';
        }
      }),
      xAxis: catAxis(true),
      yAxis: [
        valAxis('家数'),
        valAxis('连板', { min: 0, splitLine: { show: false } })
      ],
      series: [
        { name: '涨停', type: 'bar', data: rows.map(function (r) { return toNum(r.zt); }), barMaxWidth: 8, itemStyle: { color: '#f2495c', borderRadius: [2, 2, 0, 0] } },
        { name: '跌停', type: 'bar', data: rows.map(function (r) { return toNum(r.dt); }), barMaxWidth: 8, itemStyle: { color: '#22c55e', borderRadius: [2, 2, 0, 0] } },
        { name: '最高连板', type: 'line', yAxisIndex: 1, data: rows.map(function (r) { return toNum(r.max_consecutive); }), symbol: 'circle', symbolSize: 4, showSymbol: false, connectNulls: false, smooth: true, lineStyle: { width: 2, color: '#f5b042' }, itemStyle: { color: '#f5b042' } }
      ]
    };
  }

  /* ---------- 题材页：题材族水温（近 30 日；排除 其他题材/未命名族） ---------- */
  function themeTempData() {
    const tr = (state.data && state.data.trends) || {};
    const fam = tr.families || {};
    const dates = Array.isArray(fam.dates) ? fam.dates.filter(Boolean) : [];
    const all = Array.isArray(fam.series) ? fam.series.filter(function (s) {
      return s && s.family && Array.isArray(s.points) && s.points.length;
    }) : [];
    const usable = all.filter(function (s) { return !/其他|未命名/.test(String(s.family || '')); });
    return { dates: dates, usable: usable, range: state.themeTempRange === 20 ? 20 : 30 };
  }
  /* ============================================================
   * 总览趋势行（task-43）：情绪周期 / 量能 双折线（60 日默认，20/60/120）
   * 数据 data.trends.sentiment；缺失整行隐藏；ECharts 不可用降级；会话记忆
   * ============================================================ */
  function ovTrendRangeValue() {
    const n = Number(state.ovTrendRange);
    return [20, 60, 120].indexOf(n) >= 0 ? n : 60;
  }
  function ovTrendRows() {
    const rows = trendRows();
    const range = ovTrendRangeValue();
    return rows.slice(-Math.min(range, rows.length));
  }
  function ovTrendPanelVisible(panel) {
    return !!(panel && !panel.hidden && !panel.classList.contains('v4-collapsed'));
  }
  function ovTrendMetaText(elId, label, rows) {
    const el = $(elId);
    if (!el) return;
    el.textContent = label + ' · 近 ' + rows.length + ' 日' + (rows.length ? '（' + rows[0].date + ' ~ ' + rows[rows.length - 1].date + '）' : '');
  }
  function renderOverviewTrends() {
    const row = $('ov-trend-row');
    if (!row) return;
    const all = trendRows();
    if (!all.length) {
      row.hidden = true;
      if (state.ovSentimentTrendChart) { try { state.ovSentimentTrendChart.dispose(); } catch (err) { /* ignore */ } state.ovSentimentTrendChart = null; }
      if (state.ovVolumeTrendChart) { try { state.ovVolumeTrendChart.dispose(); } catch (err) { /* ignore */ } state.ovVolumeTrendChart = null; }
      return;
    }
    row.hidden = false;
    const range = ovTrendRangeValue();
    Array.prototype.forEach.call(row.querySelectorAll('[data-ov-range]'), function (btn) {
      const active = Number(btn.dataset.ovRange) === range;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.onclick = function () {
        const next = Number(btn.dataset.ovRange);
        if ([20, 60, 120].indexOf(next) < 0 || next === ovTrendRangeValue()) return;
        state.ovTrendRange = next;
        renderOverviewTrends();
      };
    });
    const rows = ovTrendRows();
    ovTrendMetaText('ov-sentiment-meta', '情绪周期', rows);
    ovTrendMetaText('ov-volume-meta', '量能', rows);
    initOverviewTrendsCharts();
  }
  function initOverviewTrendsCharts() {
    if (!state.data) return;
    if (!trendRows().length) return;
    const rows = ovTrendRows();
    const charts = [
      { id: 'ov-trend-sentiment-chart', fbId: 'ov-sentiment-fallback', panelId: 'panel-ov-sentiment-trend', key: 'ovSentimentTrendChart', build: ovSentimentTrendOption, label: '情绪周期折线图' },
      { id: 'ov-trend-volume-chart', fbId: 'ov-volume-fallback', panelId: 'panel-ov-volume-trend', key: 'ovVolumeTrendChart', build: ovVolumeTrendOption, label: '量能折线图' }
    ];
    charts.forEach(function (cfg) {
      const panel = $(cfg.panelId);
      const el = $(cfg.id);
      if (!panel || !el || !ovTrendPanelVisible(panel)) return;
      if (el.offsetParent === null || el.clientWidth < 30) return;
      const fb = $(cfg.fbId);
      if (typeof echarts === 'undefined') {
        if (fb) { fb.hidden = false; fb.textContent = '图表库未加载，暂无法绘制' + cfg.label + '（数据已就绪）。'; }
        el.style.display = 'none';
        return;
      }
      if (fb) fb.hidden = true;
      el.style.display = '';
      try {
        const option = cfg.build(rows);
        if (state[cfg.key] && !el.querySelector('canvas')) {
          try { state[cfg.key].dispose(); } catch (e) { /* ignore */ }
          state[cfg.key] = null;
        }
        if (state[cfg.key]) {
          state[cfg.key].setOption(option, true);
          state[cfg.key].resize();
        } else {
          state[cfg.key] = echarts.init(el);
          state[cfg.key].setOption(option, true);
        }
      } catch (err) {
        if (fb) { fb.hidden = false; fb.textContent = cfg.label + '渲染失败，已降级为数据说明。'; }
        el.style.display = 'none';
        if (state[cfg.key]) { try { state[cfg.key].dispose(); } catch (e) { /* ignore */ } state[cfg.key] = null; }
      }
    });
  }
  function ovSentimentTrendOption(rows) {
    const dates = rows.map(function (r) { return trendDateShort(r.date); });
    const textColor = '#9fb2c6';
    const axisColor = '#7f93a8';
    return {
      animationDuration: 280,
      grid: { left: 42, right: 42, top: 30, bottom: 22 },
      legend: { top: 0, right: 2, itemWidth: 12, itemHeight: 6, itemGap: 9, textStyle: { color: textColor, fontSize: 10 }, data: ['涨停', '跌停', '最高连板'] },
      tooltip: {
        trigger: 'axis', confine: true,
        backgroundColor: 'rgba(12,20,30,0.96)', borderColor: '#26384b',
        textStyle: { color: '#e7eef8', fontSize: 11 },
        formatter: function (params) {
          const idx = params && params[0] ? params[0].dataIndex : -1;
          const r = rows[idx] || {};
          return '<b>' + esc(r.date || '') + '</b>' +
            '<div>' + trendDot('#94a3b8') + '节点 ' + esc(trendStageName(r.stage)) + '</div>' +
            '<div>' + trendDot('#f2495c') + '涨停 ' + fmtInt(r.zt) + ' 家　' + trendDot('#22c55e') + '跌停 ' + fmtInt(r.dt) + ' 家　' + trendDot('#f5b042') + '最高连板 ' + (toNum(r.max_consecutive) == null ? '—' : fmtInt(r.max_consecutive) + ' 板') + '</div>' +
            '<div>炸板率 ' + (toNum(r.blown_rate) == null ? '—' : (toNum(r.blown_rate) * 100).toFixed(1) + '%') + ' · 中位涨幅 ' + trendPctText(r.median_pct) + '</div>' +
            '<div>昨日涨停溢价 ' + trendPctText(r.prev_zt_avg_pct) + ' · 红盘率 ' + trendRateText(r.prev_zt_red_rate) + '</div>';
        }
      },
      xAxis: { type: 'category', data: dates, boundaryGap: false, axisLine: { lineStyle: { color: '#2a3b4f' } }, axisTick: { show: false }, axisLabel: { color: textColor, fontSize: 9, hideOverlap: true } },
      yAxis: [
        { type: 'value', name: '家', nameTextStyle: { color: axisColor, fontSize: 9 }, axisLabel: { color: axisColor, fontSize: 9 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } }, minInterval: 1 },
        { type: 'value', name: '板', min: 0, max: 10, interval: 2, nameTextStyle: { color: axisColor, fontSize: 9 }, axisLabel: { color: axisColor, fontSize: 9 }, splitLine: { show: false } }
      ],
      series: [
        { name: '涨停', type: 'line', data: rows.map(function (r) { return toNum(r.zt); }), smooth: true, symbol: 'circle', symbolSize: 3, showSymbol: false, lineStyle: { width: 2, color: '#f2495c' }, itemStyle: { color: '#f2495c' } },
        { name: '跌停', type: 'line', data: rows.map(function (r) { return toNum(r.dt); }), smooth: true, symbol: 'circle', symbolSize: 3, showSymbol: false, lineStyle: { width: 2, color: '#22c55e' }, itemStyle: { color: '#22c55e' } },
        { name: '最高连板', type: 'line', yAxisIndex: 1, data: rows.map(function (r) { return toNum(r.max_consecutive); }), smooth: true, symbol: 'circle', symbolSize: 3, showSymbol: false, lineStyle: { width: 1.8, color: '#f5b042' }, itemStyle: { color: '#f5b042' } }
      ]
    };
  }
  function ovVolumeTrendOption(rows) {
    const dates = rows.map(function (r) { return trendDateShort(r.date); });
    const textColor = '#9fb2c6';
    const axisColor = '#7f93a8';
    return {
      animationDuration: 280,
      grid: { left: 50, right: 14, top: 30, bottom: 22 },
      legend: { top: 0, right: 2, itemWidth: 12, itemHeight: 6, itemGap: 9, textStyle: { color: textColor, fontSize: 10 }, data: ['成交额', '5日均', '20日均'] },
      tooltip: {
        trigger: 'axis', confine: true,
        backgroundColor: 'rgba(12,20,30,0.96)', borderColor: '#26384b',
        textStyle: { color: '#e7eef8', fontSize: 11 },
        formatter: function (params) {
          const idx = params && params[0] ? params[0].dataIndex : -1;
          const r = rows[idx] || {};
          return '<b>' + esc(r.date || '') + '</b>' +
            '<div>' + trendDot('#3b9cff') + '成交额 ' + trendYi(r.amount_yi) + '</div>' +
            '<div>' + trendDot('#f5b042') + '5日均 ' + trendYi(r.amount_avg5_yi) + '</div>' +
            '<div>' + trendDot('#a78bfa') + '20日均 ' + trendYi(r.amount_avg20_yi) + '</div>';
        }
      },
      xAxis: { type: 'category', data: dates, boundaryGap: false, axisLine: { lineStyle: { color: '#2a3b4f' } }, axisTick: { show: false }, axisLabel: { color: textColor, fontSize: 9, hideOverlap: true } },
      yAxis: [{ type: 'value', name: '成交额(亿)', nameTextStyle: { color: axisColor, fontSize: 9 }, axisLabel: { color: axisColor, fontSize: 9, formatter: function (v) { return v >= 10000 ? (v / 10000).toFixed(1) + '万' : String(v); } }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } }],
      series: [
        {
          name: '成交额', type: 'line', data: rows.map(function (r) { return toNum(r.amount_yi); }), smooth: true, symbol: 'circle', symbolSize: 3, showSymbol: false,
          lineStyle: { width: 2, color: '#3b9cff' }, itemStyle: { color: '#3b9cff' },
          areaStyle: { color: 'rgba(59,156,255,0.14)' },
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: 'rgba(245,176,66,0.38)', type: 'dashed' },
            label: { color: '#8fa3b8', fontSize: 9, formatter: '{b}', position: 'insideEndTop', backgroundColor: 'rgba(12,20,30,0.65)', padding: [1, 3] },
            data: [
              { yAxis: 11000, name: '1.1万亿', label: { color: '#8fa3b8', fontSize: 9, formatter: '{b}', position: 'insideEndTop', backgroundColor: 'rgba(12,20,30,0.65)', padding: [1, 3] } },
              { yAxis: 12000, name: '1.2万亿', label: { color: '#8fa3b8', fontSize: 9, formatter: '{b}', position: 'insideStartTop', backgroundColor: 'rgba(12,20,30,0.65)', padding: [1, 3] } }
            ]
          }
        },
        { name: '5日均', type: 'line', data: rows.map(function (r) { return toNum(r.amount_avg5_yi); }), smooth: true, symbol: 'none', connectNulls: false, lineStyle: { width: 1.8, color: '#f5b042' }, itemStyle: { color: '#f5b042' } },
        { name: '20日均', type: 'line', data: rows.map(function (r) { return toNum(r.amount_avg20_yi); }), smooth: true, symbol: 'none', connectNulls: false, lineStyle: { width: 1.8, color: '#a78bfa' }, itemStyle: { color: '#a78bfa' } }
      ]
    };
  }

  function renderThemeTemperature() {
    const panel = $('panel-theme-temp');
    if (!panel) return;
    const d = themeTempData();
    if (!d.dates.length || !d.usable.length) {
      panel.hidden = true;
      if (state.themeTempChart) { try { state.themeTempChart.dispose(); } catch (err) { /* ignore */ } state.themeTempChart = null; }
      return;
    }
    panel.hidden = false;
    const range = d.range;
    Array.prototype.forEach.call(panel.querySelectorAll('[data-trend-range]'), function (btn) {
      const active = Number(btn.dataset.trendRange) === range;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.onclick = function () {
        const next = Number(btn.dataset.trendRange) === 20 ? 20 : 30;
        if (next === state.themeTempRange) return;
        state.themeTempRange = next;
        renderThemeTemperature();
      };
    });
    const n = Math.min(range, d.dates.length);
    const ds = d.dates.slice(-n);
    const top = d.usable.slice().sort(function (a, b) { return (toNum(b.total_5d) || 0) - (toNum(a.total_5d) || 0); }).slice(0, 6);
    const meta = $('theme-temp-meta');
    if (meta) meta.textContent = 'Top ' + top.length + ' 族 · 近 ' + n + ' 日（' + ds[0] + ' ~ ' + ds[ds.length - 1] + '）· 按近5日合计排序';
    const note = $('theme-temp-note');
    if (note) {
      note.hidden = false;
      note.textContent = '同花顺涨停板块前20成分股按族去重；0=当日该族无板块在前20（低估口径）；历史 ' + d.dates.length + ' 个交易日；已剔除其他题材/未命名族。';
      note.title = (state.data && state.data.trends && state.data.trends.note) ? String(state.data.trends.note) : note.textContent;
    }
    initThemeTempChart();
  }
  function initThemeTempChart() {
    const panel = $('panel-theme-temp');
    const el = $('theme-temp-chart');
    if (!panel || panel.hidden || !el) return;
    if (el.offsetParent === null || el.clientWidth < 30) return;
    const d = themeTempData();
    if (!d.dates.length || !d.usable.length) return;
    const n = Math.min(d.range, d.dates.length);
    const ds = d.dates.slice(-n);
    const top = d.usable.slice().sort(function (a, b) { return (toNum(b.total_5d) || 0) - (toNum(a.total_5d) || 0); }).slice(0, 6);
    const fb = $('theme-temp-fallback');
    if (typeof echarts === 'undefined') {
      if (fb) { fb.hidden = false; fb.textContent = '图表库未加载，暂无法绘制题材族水温趋势图（数据已就绪）。'; }
      el.style.display = 'none';
      return;
    }
    if (fb) fb.hidden = true;
    el.style.display = '';
    try {
      const option = themeTempOption(ds, top, n);
      if (state.themeTempChart && !el.querySelector('canvas')) {
        try { state.themeTempChart.dispose(); } catch (e) { /* ignore */ }
        state.themeTempChart = null;
      }
      if (state.themeTempChart) {
        state.themeTempChart.setOption(option, true);
        state.themeTempChart.resize();
      } else {
        state.themeTempChart = echarts.init(el);
        state.themeTempChart.setOption(option, true);
      }
    } catch (err) {
      if (fb) { fb.hidden = false; fb.textContent = '趋势图渲染失败，已降级为数据说明。'; }
      el.style.display = 'none';
      if (state.themeTempChart) { try { state.themeTempChart.dispose(); } catch (e) { /* ignore */ } state.themeTempChart = null; }
    }
  }
  function themeTempOption(dates, top, n) {
    const cats = dates.map(trendDateShort);
    return {
      color: TREND_PALETTE,
      animationDuration: 300,
      tooltip: {
        trigger: 'axis', confine: true,
        backgroundColor: 'rgba(12,20,30,0.96)', borderColor: '#26384b',
        textStyle: { color: '#e7eef8', fontSize: 11 },
        formatter: function (params) {
          const idx = params && params[0] ? params[0].dataIndex : -1;
          let html = '<b>' + esc(dates[idx] || '') + '</b>';
          (params || []).forEach(function (p) {
            html += '<div>' + (p.marker || '') + esc(String(p.seriesName || '')) + ' ' + (p.value == null ? '—' : esc(String(p.value))) + ' 家</div>';
          });
          return html;
        }
      },
      legend: {
        type: 'scroll', top: 0, left: 0, right: 0,
        itemWidth: 10, itemHeight: 6, itemGap: 9,
        textStyle: { color: '#9fb2c6', fontSize: 10 },
        pageIconSize: 9, pageTextStyle: { color: '#7f93a8', fontSize: 9 },
        data: top.map(function (f) { return f.family; })
      },
      grid: { left: 40, right: 14, top: 44, bottom: 26 },
      xAxis: {
        type: 'category', data: cats, boundaryGap: false,
        axisLine: { lineStyle: { color: '#2a3b4f' } }, axisTick: { show: false },
        axisLabel: { color: '#9fb2c6', fontSize: 9, hideOverlap: true }
      },
      yAxis: {
        type: 'value', name: '家', minInterval: 1,
        nameTextStyle: { color: '#7f93a8', fontSize: 9 },
        axisLabel: { color: '#7f93a8', fontSize: 9 },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } }
      },
      series: top.map(function (f) {
        return {
          name: f.family, type: 'line',
          data: (Array.isArray(f.points) ? f.points : []).slice(-n),
          smooth: true, symbol: 'circle', symbolSize: 4, showSymbol: false, connectNulls: false,
          lineStyle: { width: 2 }, emphasis: { focus: 'series' }
        };
      })
    };
  }

  function renderReview() {
    const stepsEl = $('review-steps');
    if (!stepsEl) return;
    const data = state.data || {};
    const review = data.review_flow;
    const dateEl = $('review-date');
    const summaryEl = $('review-summary');
    if (!review || typeof review !== 'object') {
      if (dateEl) dateEl.textContent = '--';
      if (summaryEl) summaryEl.hidden = true;
      stepsEl.innerHTML = '<div class="empty-state"><div class="empty-title">暂无复盘数据</div>' +
        '<div class="empty-sub">该交易日未生成 review_flow，或数据仍在生成中。</div></div>';
      return;
    }
    if (summaryEl) summaryEl.hidden = false;
    if (dateEl) dateEl.textContent = (review.date || data.date || '') + ' 复盘';
    const s1 = review.step1_index || {};
    const s2 = review.step2_amount || {};
    const s3 = review.step3_zt || {};
    const s4 = review.step4_breadth || {};
    const s5 = review.step5_boards || {};
    const s6 = review.step6_candidates || {};
    const s7 = review.step7_ladder || {};
    const s8 = review.step8_watch || {};
    const zone = s2.zone || {};
    if (summaryEl) {
      const textEl = summaryEl.querySelector('.review-summary-text');
      const parts = [];
      if (s1.style && s1.style.label) parts.push('风格 ' + s1.style.label);
      if (zone.code) parts.push('量能 ' + zone.code + (s2.trend ? '（' + s2.trend + '）' : ''));
      if (s3.zt != null) parts.push('涨停 ' + fmtInt(s3.zt) + (s3.label ? '（' + s3.label + '）' : ''));
      if (s4.label) parts.push('涨跌分布 ' + s4.label);
      if (textEl) textEl.textContent = parts.join(' · ') + (s2.crossing ? ' ｜ ' + s2.crossing : '');
    }

    const cards = [];

    // ① 指数结构与风格
    const indexItems = Array.isArray(s1.items) ? s1.items : [];
    const indexRows = indexItems.map(function (item) {
      const pct = toNum(item.pct);
      return '<div class="rv-index"><span class="rv-idx-name">' + esc(item.name || item.code || '—') + '</span>' +
        '<span class="rv-idx-close">' + (toNum(item.close) == null ? '—' : toNum(item.close).toFixed(2)) + '</span>' +
        '<span class="rv-idx-pct ' + (pct == null ? '' : pct > 0 ? 'up' : pct < 0 ? 'down' : '') + '">' + reviewPctText(item.pct) + '</span></div>';
    }).join('');
    const style = s1.style || {};
    cards.push(reviewCardHTML('①', '指数结构与风格', style.label || '—', 'badge-style',
      '<div class="rv-index-grid">' + (indexRows || '<span class="rv-muted">暂无指数数据</span>') + '</div>' +
      (style.detail ? '<div class="rv-note">' + esc(style.detail) + '</div>' : '')));

    // ② 市场量能
    const ratiosHTML = [
      { label: '环比昨日', value: s2.ratio_prev },
      { label: '较5日均', value: s2.ratio5 },
      { label: '较20日均', value: s2.ratio20 }
    ].map(function (item) {
      const ratio = toNum(item.value);
      const cls = ratio == null ? '' : ratio > 1 ? 'up' : ratio < 1 ? 'down' : '';
      return '<div class="rv-ratio"><span>' + item.label + '</span><b class="' + cls + '">' + reviewRatioText(item.value) + '</b></div>';
    }).join('');
    const trendCls = s2.trend === '放量' ? 'up' : s2.trend === '缩量' ? 'down' : '';
    cards.push(reviewCardHTML('②', '市场量能', zone.code || '—', reviewZoneClass(zone.code),
      '<div class="rv-amount-row">' +
      '<div class="rv-big"><b>' + esc(reviewYi(s2.total_yi)) + '</b><span>两市成交额</span></div>' +
      '<div class="rv-ratio-grid">' + ratiosHTML + '</div></div>' +
      '<div class="rv-zone-line"><span class="review-badge ' + reviewZoneClass(zone.code) + '">' + esc(zone.code || '—') + ' · ' + esc(zone.range || '') + '</span>' +
      '<span class="rv-trend ' + trendCls + '">' + esc(s2.trend || '—') + '</span>' +
      (zone.desc ? '<span class="rv-note-inline">' + esc(zone.desc) + '</span>' : '') + '</div>' +
      (s2.crossing ? '<div class="rv-crossing" title="量能区间穿越提示">⚡ ' + esc(s2.crossing) + '</div>' : '')));

    // ③ 涨停温度
    const ztDelta = toNum(s3.delta_zt);
    const dtDelta = toNum(s3.delta_dt);
    const blown = toNum(s3.blown_rate);
    cards.push(reviewCardHTML('③', '涨停温度', s3.label || '—', 'badge-heat',
      '<div class="rv-stat-row">' +
      '<div class="rv-stat"><span class="rv-stat-label">涨停</span><b class="up">' + fmtInt(s3.zt) + '</b>' +
      '<span class="rv-stat-sub">' + (ztDelta == null ? '—' : (ztDelta > 0 ? '▲ +' : ztDelta < 0 ? '▼ ' : '') + fmtInt(ztDelta)) + '（昨 ' + fmtInt(s3.prev_zt) + '）</span></div>' +
      '<div class="rv-stat"><span class="rv-stat-label">跌停</span><b class="' + (toNum(s3.dt) > 0 ? 'down' : '') + '">' + fmtInt(s3.dt) + '</b>' +
      '<span class="rv-stat-sub">' + (dtDelta == null ? '—' : (dtDelta > 0 ? '▲ +' : dtDelta < 0 ? '▼ ' : '') + fmtInt(dtDelta)) + '（昨 ' + fmtInt(s3.prev_dt) + '）</span></div>' +
      '<div class="rv-stat"><span class="rv-stat-label">炸板率</span><b>' + (blown == null ? '—' : (blown <= 1 ? (blown * 100).toFixed(2) : blown.toFixed(2)) + '%') + '</b>' +
      '<span class="rv-stat-sub">封板质量参考</span></div>' +
      '</div>'));

    // 趋势卡（task-42）：放在 ③/④ 之间，独立卡片，不占 ①-⑧ 编号；缺 trends 隐藏
    if (trendRows().length) cards.push(reviewTrendsCardHTML());

    // ④ 涨跌分布
    const cur = s4.current || {};
    const prev = s4.prev || {};
    const dists = [
      { label: '涨 >5%', count: cur.up5, ratio: cur.up5_ratio, prevCount: prev.up5, cls: 'up' },
      { label: '涨 0~5%', count: cur.up0_5, ratio: null, prevCount: prev.up0_5, cls: 'up' },
      { label: '跌 0~-5%', count: cur.down0_5, ratio: null, prevCount: prev.down0_5, cls: 'down' },
      { label: '跌 <-5%', count: cur.down5, ratio: cur.dn5_ratio, prevCount: prev.down5, cls: 'down' }
    ];
    const distHTML = dists.map(function (item) {
      const count = toNum(item.count) || 0;
      const total = toNum(cur.total) || 0;
      const ratio = toNum(item.ratio) != null ? toNum(item.ratio) : (total ? count / total * 100 : 0);
      const diff = toNum(item.prevCount) != null ? count - toNum(item.prevCount) : null;
      return '<div class="rv-dist">' +
        '<span class="rv-dist-label">' + esc(item.label) + '</span>' +
        '<div class="rv-dist-bar"><i class="' + item.cls + '" style="width:' + Math.max(1, Math.min(100, ratio)).toFixed(1) + '%"></i></div>' +
        '<b class="rv-dist-count ' + item.cls + '">' + fmtInt(count) + '<small> 只 · ' + ratio.toFixed(1) + '%</small></b>' +
        (diff == null ? '' : '<span class="rv-dist-delta ' + (diff > 0 ? 'up' : diff < 0 ? 'down' : '') + '">' + (diff > 0 ? '+' : '') + fmtInt(diff) + ' vs 昨</span>') +
        '</div>';
    }).join('');
    cards.push(reviewCardHTML('④', '涨跌分布', s4.label || '—', 'badge-breadth',
      '<div class="rv-dist-total">全市场 ' + fmtInt(cur.total) + ' 只（剔北交所）</div>' +
      '<div class="rv-dist-list">' + distHTML + '</div>' +
      '<div class="rv-dist-chart" id="rv-breadth-chart" aria-label="涨跌分布柱状图（今日 vs 昨日）"></div>'));

    // ⑤ 题材板块与资金
    const gainChips = (Array.isArray(s5.top_gain) ? s5.top_gain : []).map(function (item) {
      return '<div class="rv-board-chip" title="' + esc((item.name || '') + ' · 涨幅 ' + reviewPctText(item.change) + ' · 涨停 ' + fmtInt(item.limit_up_num) + ' 家 · ' + (item.high || '') + ' · 活跃 ' + fmtInt(item.days) + ' 天') + '">' +
        '<span class="rv-board-name">' + esc(item.name || '—') + '</span>' +
        '<span class="rv-board-change up">' + reviewPctText(item.change) + '</span>' +
        '<span class="rv-board-meta">涨停 ' + fmtInt(item.limit_up_num) + ' · ' + esc(item.high || '—') + ' · 活跃 ' + fmtInt(item.days) + ' 天</span></div>';
    }).join('');
    const lossChips = (Array.isArray(s5.top_loss) ? s5.top_loss : []).map(function (item) {
      return '<div class="rv-board-chip" title="' + esc((item.name || '') + ' · 涨幅 ' + reviewPctText(item.change) + ' · 涨停 ' + fmtInt(item.limit_up_num) + ' 家') + '">' +
        '<span class="rv-board-name">' + esc(item.name || '—') + '</span>' +
        '<span class="rv-board-change ' + (toNum(item.change) > 0 ? 'up' : 'down') + '">' + reviewPctText(item.change) + '</span>' +
        '<span class="rv-board-meta">涨停 ' + fmtInt(item.limit_up_num) + ' · ' + esc(item.high || '—') + '</span></div>';
    }).join('');
    const flowRows = function (list) {
      return (Array.isArray(list) ? list : []).map(function (item) {
        const net = toNum(item.main_net_yi);
        const kindText = item.kind === 'industry' ? '行业' : item.kind === 'concept' ? '概念' : (item.kind || '—');
        return '<div class="rv-flow-row">' +
          '<span class="rv-flow-kind">' + esc(kindText) + '</span>' +
          '<span class="rv-flow-name">' + esc(item.name || '—') + '</span>' +
          '<span class="rv-flow-pct ' + (toNum(item.pct) > 0 ? 'up' : toNum(item.pct) < 0 ? 'down' : '') + '">' + reviewPctText(item.pct) + '</span>' +
          '<span class="rv-flow-net ' + (net > 0 ? 'up' : net < 0 ? 'down' : '') + '">' + (net == null ? '—' : (net > 0 ? '+' : '') + net.toFixed(1) + '亿') + '</span></div>';
      }).join('');
    };
    const continuityChips = (Array.isArray(s5.continuity) ? s5.continuity : []).map(function (item) {
      return '<span class="rv-cont-chip" title="' + esc((item.name || '') + ' · ' + (item.continuity || '') + ' · 涨停 ' + fmtInt(item.limit_up_num)) + '">' +
        esc(item.name || '—') + '<small>' + esc(item.continuity || '') + '</small></span>';
    }).join('');
    cards.push(reviewCardHTML('⑤', '题材板块与资金', (s5.top_gain && s5.top_gain[0] ? s5.top_gain[0].name : '—'), 'badge-theme',
      '<div class="rv-board-cols">' +
      '<div><h4>涨幅前 10</h4><div class="rv-board-list">' + (gainChips || '<span class="rv-muted">暂无</span>') + '</div></div>' +
      '<div><h4>涨幅榜后 10（相对弱势）</h4><div class="rv-board-list">' + (lossChips || '<span class="rv-muted">暂无</span>') + '</div></div>' +
      '</div>' +
      '<div class="rv-flow-cols">' +
      '<div><h4>主力净流入前 10</h4><div class="rv-flow-table">' + (flowRows(s5.inflow) || '<span class="rv-muted">暂无</span>') + '</div></div>' +
      '<div><h4>主力净流出前 10</h4><div class="rv-flow-table">' + (flowRows(s5.outflow) || '<span class="rv-muted">暂无</span>') + '</div></div>' +
      '</div>' +
      (continuityChips ? '<div class="rv-cont-row"><h4>题材延续性</h4><div class="rv-cont-chips">' + continuityChips + '</div></div>' : '')));

    // ⑥ 涨停与成交额榜
    const common = s6.common_industries || {};
    const commonChips = function (list, cls) {
      return (Array.isArray(list) ? list : []).map(function (item) {
        return '<span class="rv-industry-chip ' + cls + '">' + esc(item.industry || '—') + '<small>' + fmtInt(item.count) + '</small></span>';
      }).join('');
    };
    const leaderList = Array.isArray(s6.potential_leaders) ? s6.potential_leaders : [];
    const leaders = leaderList.map(function (item) {
      return '<div class="rv-leader" title="' + esc((item.name || '') + ' · ' + (item.reason || '')) + '">' +
        '<div class="rv-leader-head"><b>' + esc(item.name || '—') + '</b><span class="rv-leader-code">' + esc(item.code || '') + '</span>' +
        '<span class="rv-leader-badge">' + fmtInt(item.consecutive) + '板</span></div>' +
        '<div class="rv-leader-meta">' + esc(item.industry || '—') + ' · ' + fmtInt(item.amount_yi) + '亿</div>' +
        '<div class="rv-leader-reason">' + esc(item.reason || '—') +
        (item.capacity_core ? '<span class="rv-cap-tag">容量核心</span>' : '') + '</div></div>';
    }).join('');
    const listRows = function (list, type) {
      return (Array.isArray(list) ? list : []).map(function (item, index) {
        if (type === 'zt') {
          return '<div class="rv-list-row"><span class="rv-list-rank">' + (index + 1) + '</span>' +
            '<span class="rv-list-name">' + esc(item.name || '—') + '<small>' + esc(item.code || '') + '</small></span>' +
            '<span class="rv-list-meta">' + fmtInt(item.consecutive) + '板</span>' +
            '<span class="rv-list-meta">' + fmtInt(item.amount_yi) + '亿</span>' +
            '<span class="rv-list-industry">' + esc(item.industry || '—') + '</span></div>';
        }
        return '<div class="rv-list-row"><span class="rv-list-rank">' + (index + 1) + '</span>' +
          '<span class="rv-list-name">' + esc(item.name || '—') + '<small>' + esc(item.code || '') + '</small></span>' +
          '<span class="rv-list-meta ' + (toNum(item.pct) > 0 ? 'up' : toNum(item.pct) < 0 ? 'down' : '') + '">' + reviewPctText(item.pct) + '</span>' +
          '<span class="rv-list-meta">' + fmtInt(item.amount_yi) + '亿</span>' +
          '<span class="rv-list-industry">' + esc(item.industry || '—') + ' · 流通 ' + fmtInt(item.float_mktcap_yi) + '亿</span></div>';
      }).join('');
    };
    const ztList = Array.isArray(s6.zt_list) ? s6.zt_list : [];
    const bigList = Array.isArray(s6.big_amount) ? s6.big_amount : [];
    const counts = s6.counts || {};
    const listBlock = function (title, list, type, totalCount) {
      const first = list.slice(0, 20);
      const rest = list.slice(20);
      const totalText = fmtInt(list.length) + (totalCount != null && totalCount > list.length ? '（后台 ' + fmtInt(totalCount) + '）' : '');
      return '<div class="rv-list-block"><h4>' + title + '（前 20 / 共 ' + totalText + '）</h4>' +
        '<div class="rv-list-head"><span>#</span><span>股票</span><span>' + (type === 'zt' ? '连板' : '涨幅') + '</span><span>成交额</span><span>行业</span></div>' +
        '<div class="rv-list-body">' + (listRows(first, type) || '<span class="rv-muted">暂无</span>') + '</div>' +
        (rest.length ? '<details class="rv-list-more"><summary>展开其余 ' + fmtInt(rest.length) + ' 只</summary>' +
          '<div class="rv-list-body rv-list-scroll">' + listRows(rest, type) + '</div></details>' : '') +
        '</div>';
    };
    cards.push(reviewCardHTML('⑥', '涨停与成交额榜', '潜在龙头 ' + fmtInt(leaderList.length) + ' 只', 'badge-candidate',
      '<div class="rv-common-row"><span>涨停共性行业</span><div class="rv-industry-chips">' + (commonChips(common.zt, 'zt') || '<span class="rv-muted">暂无</span>') + '</div></div>' +
      '<div class="rv-common-row"><span>成交额≥20亿共性行业</span><div class="rv-industry-chips">' + (commonChips(common.big_amount, 'big') || '<span class="rv-muted">暂无</span>') + '</div></div>' +
      '<div class="rv-leader-grid">' + (leaders || '<span class="rv-muted">暂无潜在龙头</span>') + '</div>' +
      '<div class="rv-list-cols">' + listBlock('涨停榜', ztList, 'zt', counts.zt) + listBlock('成交额榜', bigList, 'big', counts.big_amount) + '</div>'));

    // ⑦ 连板梯队与断板
    const levels = Array.isArray(s7.levels) ? s7.levels : [];
    const levelChips = levels.map(function (level) {
      const names = Array.isArray(level.names) ? level.names : [];
      const nameText = names.slice(0, 4).join('、') + (names.length > 4 ? ' 等' + names.length + '只' : '');
      return '<div class="rv-level"><b>' + fmtInt(level.height) + '板</b><span class="rv-level-count">' + fmtInt(level.count) + ' 只</span>' +
        '<span class="rv-level-names" title="' + esc(names.join('、')) + '">' + esc(nameText || '—') + '</span></div>';
    }).join('');
    const broken = Array.isArray(s7.broken) ? s7.broken : [];
    const brokenRows = broken.map(function (item) {
      return '<div class="rv-broken-row">' + esc(item.name || '—') + '<small>' + esc(item.code || '') + '</small><span>昨 ' + fmtInt(item.prev_consecutive) + ' 板</span></div>';
    }).join('');
    cards.push(reviewCardHTML('⑦', '连板梯队与断板', '最高 ' + fmtInt(s7.max_board) + ' 板', 'badge-ladder',
      '<div class="rv-ladder-top"><div class="rv-big"><b>' + fmtInt(s7.max_board) + '</b><span>最高连板</span></div>' +
      '<div class="rv-level-list">' + (levelChips || '<span class="rv-muted">暂无连板</span>') + '</div></div>' +
      '<div class="rv-broken"><h4>断板股（显示 ' + fmtInt(broken.length) + ' / 共 ' + fmtInt(s7.broken_count) + ' 只）</h4>' +
      '<div class="rv-broken-list">' + (brokenRows || '<span class="rv-muted">暂无断板</span>') + '</div></div>'));

    // ⑧ 核心观测
    const idxWatch = (Array.isArray(s8.indices) ? s8.indices : []).map(function (item) {
      return '<span class="rv-watch-index ' + (toNum(item.pct) > 0 ? 'up' : toNum(item.pct) < 0 ? 'down' : '') + '">' + esc(item.name || '—') + ' ' + reviewPctText(item.pct) + '</span>';
    }).join('');
    const groups = s8.groups || {};
    const groupMeta = [
      { key: 'cpo', title: 'CPO 三剑客' },
      { key: 'consume', title: '消费核心' },
      { key: 'finance', title: '金融核心' },
      { key: 'bank', title: '银行核心' }
    ];
    const groupTables = groupMeta.map(function (group) {
      const rows = (Array.isArray(groups[group.key]) ? groups[group.key] : []).map(function (item) {
        return '<div class="rv-group-row"><span class="rv-group-name">' + esc(item.name || '—') + '</span>' +
          '<span class="' + (toNum(item.pct) > 0 ? 'up' : toNum(item.pct) < 0 ? 'down' : '') + '">' + reviewPctText(item.pct) + '</span>' +
          '<span class="rv-group-amt">' + fmtInt(item.amount_yi) + '亿</span>' +
          '<span class="rv-group-pct5 ' + (toNum(item.pct5) > 0 ? 'up' : toNum(item.pct5) < 0 ? 'down' : '') + '">5日 ' + reviewPctText(item.pct5) + '</span></div>';
      }).join('');
      return '<div class="rv-group"><h4>' + group.title + '</h4>' + (rows || '<span class="rv-muted">暂无</span>') + '</div>';
    }).join('');
    const etfChips = (Array.isArray(s8.etf) ? s8.etf : []).map(function (item) {
      const label = item.label || '—';
      const cls = label === '放量' ? 'vol-up' : label === '缩量' ? 'vol-down' : 'vol-flat';
      return '<div class="rv-etf ' + cls + '" title="' + esc((item.name || '') + ' · 涨跌 ' + reviewPctText(item.pct) + ' · 量比 ' + (toNum(item.vol_ratio) == null ? '—' : Number(item.vol_ratio).toFixed(2)) + ' · ' + label) + '">' +
        '<span class="rv-etf-name">' + esc(item.name || '—') + '</span>' +
        '<span class="' + (toNum(item.pct) > 0 ? 'up' : toNum(item.pct) < 0 ? 'down' : '') + '">' + reviewPctText(item.pct) + '</span>' +
        '<span class="rv-etf-meta">量比 ' + (toNum(item.vol_ratio) == null ? '—' : Number(item.vol_ratio).toFixed(2)) + '</span>' +
        '<span class="rv-vol-badge">' + esc(label) + '</span></div>';
    }).join('');
    const coreRows = (Array.isArray(s8.capacity_core) ? s8.capacity_core : []).map(function (item) {
      return '<div class="rv-core-row"><span class="rv-core-name">' + esc(item.name || '—') + '<small>' + esc(item.code || '') + '</small></span>' +
        '<span class="' + (toNum(item.pct) > 0 ? 'up' : toNum(item.pct) < 0 ? 'down' : '') + '">' + reviewPctText(item.pct) + '</span>' +
        '<span class="rv-core-prior">前序主升 ' + (toNum(item.prior_main_gain) == null ? '—' : '+' + Number(item.prior_main_gain).toFixed(1) + '%') + '</span>' +
        '<span class="rv-core-state">' + esc(item.state || '—') + '</span></div>';
    }).join('');
    const etfUpCount = (Array.isArray(s8.etf) ? s8.etf : []).filter(function (item) { return item.label === '放量'; }).length;
    cards.push(reviewCardHTML('⑧', '核心观测', '宽基 ETF 放量 ' + etfUpCount + ' / ' + (Array.isArray(s8.etf) ? s8.etf.length : 0), 'badge-watch',
      '<div class="rv-watch-top"><div class="rv-watch-indices">' + (idxWatch || '<span class="rv-muted">暂无指数</span>') + '</div>' +
      '<div class="rv-group-grid">' + groupTables + '</div></div>' +
      '<div class="rv-etf-row"><h4>宽基 ETF 量能</h4><div class="rv-etf-list">' + (etfChips || '<span class="rv-muted">暂无 ETF</span>') + '</div></div>' +
      '<div class="rv-core-block"><h4>容量核心池</h4><div class="rv-core-list">' + (coreRows || '<span class="rv-muted">暂无</span>') + '</div></div>'));

    if (state.reviewTrendsChart) {
      try { state.reviewTrendsChart.dispose(); } catch (err) { /* ignore */ }
      state.reviewTrendsChart = null;
    }
    stepsEl.innerHTML = cards.join('');
    if (state.reviewBreadthChart) {
      try { state.reviewBreadthChart.dispose(); } catch (err) { /* ignore */ }
      state.reviewBreadthChart = null;
    }
    setTimeout(initReviewBreadthChart, 0);
    bindReviewTrendControls();
    setTimeout(initReviewTrendsChart, 0);
  }

  function initReviewBreadthChart() {
    const el = $('rv-breadth-chart');
    if (!el || typeof echarts === 'undefined') return;
    if (el.offsetParent === null || el.clientWidth < 30) return;
    if (state.reviewBreadthChart) {
      if (!el.querySelector('canvas')) {
        // 隐藏期间 resize 等极端情况下 canvas 被移除：销毁重建，避免永久空白
        try { state.reviewBreadthChart.dispose(); } catch (err) { /* ignore */ }
        state.reviewBreadthChart = null;
      } else {
        try { state.reviewBreadthChart.resize(); } catch (err) { /* ignore */ }
        return;
      }
    }
    const rf = (state.data && state.data.review_flow) || {};
    const s4 = rf.step4_breadth || {};
    const cur = s4.current || {};
    const prev = s4.prev || {};
    const cats = ['涨>5%', '涨0~5%', '跌0~-5%', '跌<-5%'];
    const today = [cur.up5, cur.up0_5, cur.down0_5, cur.down5].map(function (v) { return toNum(v) || 0; });
    const yest = [prev.up5, prev.up0_5, prev.down0_5, prev.down5].map(function (v) { return toNum(v) || 0; });
    if (!today.some(function (v) { return v > 0; }) && !yest.some(function (v) { return v > 0; })) return;
    const chart = echarts.init(el);
    state.reviewBreadthChart = chart;
    chart.setOption({
      animationDuration: 360,
      grid: { left: 46, right: 10, top: 24, bottom: 22 },
      tooltip: {
        trigger: 'axis', axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(12,20,30,0.96)', borderColor: '#26384b',
        textStyle: { color: '#e7eef8', fontSize: 11 }
      },
      legend: { data: ['今日', '昨日'], top: 0, right: 2, itemWidth: 10, itemHeight: 6, textStyle: { color: '#8fa3b8', fontSize: 10 } },
      xAxis: {
        type: 'category', data: cats,
        axisLine: { lineStyle: { color: '#2a3b4f' } }, axisTick: { show: false },
        axisLabel: { color: '#9fb2c6', fontSize: 10 }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
        axisLabel: { color: '#7f93a8', fontSize: 9 }
      },
      series: [
        {
          name: '今日', type: 'bar', barMaxWidth: 22, data: today,
          itemStyle: { color: function (p) { return p.dataIndex < 2 ? '#f2495c' : '#22c55e'; } }
        },
        {
          name: '昨日', type: 'bar', barMaxWidth: 22, data: yest,
          itemStyle: { color: 'rgba(148,163,184,0.42)' }
        }
      ]
    });
  }

  function renderCalendarSection() {
    const data = state.data || {};
    const risk = data.risk || {};
    const calBody = $('risk-calendar-body');
    const calMeta = $('risk-calendar-meta');
    const filterEl = $('calendar-kind-filter');
    if (!calBody) return;
    const top = Array.isArray(data.calendar) ? data.calendar : null;
    const fallback = Array.isArray(risk.calendar) ? risk.calendar : [];
    const all = (top || fallback).slice();
    const kindMeta = {
      unlock: { label: '解禁', cls: 'unlock' },
      ipo: { label: '新股', cls: 'ipo' },
      earnings: { label: '财报', cls: 'earnings' }
    };
    const counts = { all: all.length, unlock: 0, ipo: 0, earnings: 0 };
    all.forEach(function (item) {
      if (item && counts[item.kind] != null) counts[item.kind] += 1;
    });
    if (state.calendarKind !== 'all' && ['unlock', 'ipo', 'earnings'].indexOf(state.calendarKind) < 0) state.calendarKind = 'all';
    if (filterEl) {
      filterEl.innerHTML = ['all', 'unlock', 'ipo', 'earnings'].map(function (key) {
        const label = key === 'all' ? '全部' : kindMeta[key].label;
        return '<button type="button" class="calendar-kind-chip ' + (key === 'all' ? '' : kindMeta[key].cls) + (state.calendarKind === key ? ' active' : '') + '" data-kind="' + key + '">' +
          label + '<span class="cnt">' + counts[key] + '</span></button>';
      }).join('');
      Array.prototype.forEach.call(filterEl.querySelectorAll('.calendar-kind-chip'), function (chip) {
        chip.addEventListener('click', function () {
          state.calendarKind = chip.dataset.kind || 'all';
          renderCalendarSection();
        });
      });
    }
    const filtered = (state.calendarKind === 'all' ? all : all.filter(function (item) {
      return item && item.kind === state.calendarKind;
    })).sort(function (a, b) {
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
    if (calMeta) calMeta.textContent = filtered.length + ' / ' + all.length + ' 项' + (state.calendarKind === 'all' ? '' : ' · 已筛选');
    if (!filtered.length) {
      calBody.innerHTML = '<div class="empty-state"><div class="empty-title">暂无财经日历</div>' +
        '<div class="empty-sub">解禁 / 新股 / 财报预约生成后展示。</div></div>';
      return;
    }
    calBody.innerHTML = filtered.map(function (item) {
      const meta = kindMeta[item.kind] || { label: item.kind === 'ipo' ? '新股' : '事件', cls: 'other' };
      const importance = item.importance === 'high' ? 'high' : '';
      const inWatch = /关注池/.test(String(item.detail || '') + String(item.title || ''));
      return '<div class="calendar-item kind-' + meta.cls + (importance ? ' importance-high' : '') + (inWatch ? ' is-watch' : '') + '" title="' + esc(item.detail || item.title || '') + '">' +
        '<span class="cal-date">' + esc(String(item.date || '').slice(5)) + '</span>' +
        '<span class="cal-kind cal-kind-' + meta.cls + '">' + esc(meta.label) + '</span>' +
        '<div class="cal-main"><div class="cal-title">' + esc(item.title || '—') +
        (importance ? '<span class="cal-high-tag">重要</span>' : '') +
        (inWatch ? '<span class="cal-watch-tag">关注池</span>' : '') + '</div>' +
        (item.detail ? '<div class="cal-detail">' + esc(item.detail) + '</div>' : '') +
        (function () {
          const ri = unlockRatioInfo(item.ratio);
          if (!ri || String(item.title || '').indexOf('占股本') >= 0) return '';
          return '<div class="cal-detail cal-ratio">占股本 ' + esc(ri.text) + (ri.abnormal ? ' ⚠ 比例口径待核对' : '') + '</div>';
        })() +
        '</div></div>';
    }).join('');
  }

  /* ============================================================
   * 22. 页脚与错误处理
   * ============================================================ */
  function renderFooter(d) {
    const generated = $('footer-generated');
    const quality = $('footer-quality');
    generated.innerHTML = '数据生成 <b>' + esc(fmtDateTime(d.generated_at)) + '</b> · 交易日 ' + esc(d.date || '—');

    const q = d.data_quality || {};
    const notes = Array.isArray(q.notes) ? q.notes.filter(Boolean) : [];
    // 新口径：kline_stocks=形态可用（≥100 根）股票数，kline_ratio 对应比例，kline_any_stocks=任意日K数；
    // 旧口径只有 kline_stocks/kline_ratio（任意日K），新字段缺失时回退旧文案。
    const anyKlineStocks = toNum(q.kline_any_stocks);
    let klineRatio = toNum(q.kline_ratio);
    if (klineRatio == null && anyKlineStocks != null && anyKlineStocks > 0) {
      klineRatio = (toNum(q.kline_stocks) || 0) / anyKlineStocks;
    }
    const klineText = klineRatio == null ? '—' : trimZeros((klineRatio * 100).toFixed(1)) + '%';
    const pool = Array.isArray(q.pool_window) && q.pool_window.length >= 2
      ? q.pool_window[0] + ' ~ ' + q.pool_window[1]
      : '—';
    const coverageHTML = anyKlineStocks != null
      ? '形态覆盖 <b>' + esc(klineText) + '</b>（' + fmtInt(q.kline_stocks) + ' 只 · 任意日K ' + fmtInt(anyKlineStocks) + ' 只）'
      : '日K覆盖 <b>' + esc(klineText) + '</b>（' + fmtInt(q.kline_stocks) + ' 只）';
    quality.innerHTML = coverageHTML + ' · 涨停池窗口 ' + esc(pool);

    const count = $('quality-count');
    const list = $('quality-notes');
    if (count) count.textContent = notes.length + ' 条';
    if (list) {
      list.innerHTML = notes.length
        ? notes.map(function (note) { return '<li>' + esc(note) + '</li>'; }).join('')
        : '<li>暂无数据口径说明</li>';
    }
  }

  /* ============================================================
   * 23. 事件绑定
   * ============================================================ */
  /* ============================================================
   * 25. v4 壳层：侧边分组导航 + 状态条 + 页面头部 + 卡片折叠
   * ============================================================ */
  const V4_PAGE_META = {
    overview: { name: '总览', sub: '情绪节点 · 市场量能 · 主线核心', related: 'review' },
    review: { name: '复盘', sub: '8 步复盘流程', related: 'overview' },
    themes: { name: '题材', sub: '题材族 · 核心股', related: 'detail' },
    events: { name: '事件', sub: '事件驱动 · 涨停归因', related: 'risk' },
    signals: { name: '信号', sub: '五道闸 · 形态信号', related: 'detail' },
    detail: { name: '明细', sub: '涨停明细表', related: null },
    stats: { name: '统计', sub: '情绪 / 成交额 / 龙虎榜', related: 'risk' },
    risk: { name: '风险', sub: '风险雷达 · 解禁 · 日历', related: 'detail' },
    help: { name: '帮助', sub: '功能说明 · 快捷键', related: 'overview' }
  };

  function v4Data() { return state.data || {}; }
  function v4Stage() { const s = v4Data().sentiment || {}; return s.stage || {}; }
  function v4Breadth() {
    const d = v4Data();
    const envB = (d.env || {}).breadth || {};
    const sentB = (d.sentiment || {}).breadth || {};
    return {
      zt: envB.zt != null ? envB.zt : (sentB.zt_count != null ? sentB.zt_count : sentB.zt),
      dt: envB.dt != null ? envB.dt : (sentB.dt_count != null ? sentB.dt_count : sentB.dt),
      blow_rate: envB.blow_rate != null ? envB.blow_rate : sentB.blow_rate
    };
  }
  function v4ReviewParts() {
    const rf = v4Data().review_flow || {};
    const s2 = rf.step2_amount || {};
    const s5 = rf.step5_boards || {};
    const top = (Array.isArray(s5.top_gain) ? s5.top_gain : [])[0] || {};
    return { rf: rf, amount: s2, zone: s2.zone || {}, trend: s2.trend || '', top: top, style: (rf.step1_index || {}).style || {} };
  }
  function v4AmountText() {
    const zone = v4ReviewParts();
    const num = toNum(zone.amount.total_yi);
    if (num != null) return (num / 10000).toFixed(2) + '万亿';
    const total = toNum(v4Breadth().total_amount);
    if (total != null) return (total / 1e12).toFixed(2) + '万亿';
    return '--';
  }
  function v4Mainline() {
    const d = v4Data();
    const ml = d.mainline;
    if (ml && typeof ml === 'object' && (ml.name || ml.theme)) {
      return {
        name: ml.name || ml.theme || '--',
        count: toNum(ml.zt_count != null ? ml.zt_count : ml.limit_up_num),
        high: ml.high || '',
        family: ml.family || '',
        leader: (ml.leader && typeof ml.leader === 'object') ? ml.leader : {},
        boardHigh: (ml.board_high && typeof ml.board_high === 'object') ? ml.board_high : null,
        leaderBasis: ml.leader_basis || '',
        def: ml.def || '同花顺涨停板块统计 rank=1（涨停家数口径）',
        source: 'mainline'
      };
    }
    const pulse = (d.theme_pulse && typeof d.theme_pulse === 'object') ? d.theme_pulse : deriveThemePulse();
    const sp = (pulse && pulse.strongest) || {};
    if (sp.name || sp.family) {
      return {
        name: sp.name || '--',
        count: toNum(sp.zt_count != null ? sp.zt_count : sp.limit_up_num),
        high: sp.high || '',
        family: sp.family || '',
        leader: (sp.leader && typeof sp.leader === 'object') ? sp.leader : {},
        boardHigh: (sp.board_high && typeof sp.board_high === 'object') ? sp.board_high : null,
        leaderBasis: sp.leader_basis || '',
        def: '强度口径 · theme_pulse.strongest 回退',
        source: 'strength'
      };
    }
    return { name: '--', count: null, high: '', family: '', leader: {}, boardHigh: null, leaderBasis: '', def: '', source: 'none' };
  }
  function v4StageValue() {
    const stage = v4Stage();
    if (stage.label == null && stage.score == null) return '--';
    return String(stage.label == null ? '--' : stage.label) + (stage.score != null ? ' · ' + stage.score : '');
  }
  function v4ZoneClass(code) {
    return code === '过热' ? 'si-zone-hot' : code === '繁荣' ? 'si-zone-boom' : code === '混沌' ? 'si-zone-chaos' : code === '枯竭' ? 'si-zone-dry' : '';
  }

  function v4Conclusion(page) {
    const d = v4Data();
    const b = v4Breadth();
    const stage = v4Stage();
    const parts = v4ReviewParts();
    const mainline = v4Mainline();
    const maxBoard = toNum((d.ladder || {}).max_boards);
    const blow = toNum(b.blow_rate);
    if (page === 'overview') {
      const trend = parts.trend === '缩量' ? '缩量' : parts.trend === '放量' ? '放量' : '';
      const style = parts.style.label || '';
      return '今日：<b>' + esc(trend + style || '结构分化') + ' · 核心抱团</b> — 主线 ' + esc(mainline.name);
    }
    if (page === 'review') {
      return '今日：<b>' + esc(parts.style.label || '结构') + ' · 量能' + esc(parts.zone.code || '--') + '（' + esc(parts.trend || '--') + '）</b>' +
        ' — 涨停 ' + fmtInt(b.zt) + '（' + esc(String(stage.label || '--')) + '）· 最高 ' + fmtInt(maxBoard) + ' 板 · 主线 ' + esc(mainline.name);
    }
    if (page === 'themes') {
      const groups = ((d.core_pool || {}).family_groups || []).length;
      const cores = ((d.core_pool || {}).family_groups || []).reduce(function (n, g) { return n + ((g.core || []).length); }, 0);
      return '主线：<b>' + esc(mainline.name) + (mainline.count != null ? '（' + fmtInt(mainline.count) + ' 家涨停）' : '') + '</b>' +
        ' — ' + fmtInt(groups) + ' 个题材族 · 合并核心 ' + fmtInt(cores) + ' 只';
    }
    if (page === 'signals') {
      const s = d.signals || {};
      let total = 0;
      ['breakout', 'second_wave', 'dip', 'resonance'].forEach(function (k) { total += (s[k] || []).length; });
      return '五道闸命中 <b>' + fmtInt(total) + ' 条</b> — ' + (state.signalsCoreOnly ? '只看核心（默认）' : '全部信号') + ' · 涨停 ' + fmtInt(b.zt) + ' 只';
    }
    if (page === 'detail') {
      return '涨停 <b>' + fmtInt(b.zt) + ' 只</b> · 跌停 ' + fmtInt(b.dt) + ' · 炸板率 ' + (blow == null ? '--' : (blow * 100).toFixed(2) + '%') +
        ' · 最高 ' + fmtInt(maxBoard) + ' 板';
    }
    if (page === 'stats') {
      return '两市成交额 <b>' + esc(v4AmountText()) + '</b> · ' + esc(parts.zone.code || '--') + '（' + esc(parts.trend || '--') + '）' +
        ' · 涨停 ' + fmtInt(b.zt) + '/跌停 ' + fmtInt(b.dt);
    }
    if (page === 'risk') {
      const rs = (d.risk || {}).summary || {};
      return '风险股票 <b>' + fmtInt(rs.stocks) + ' 只</b> — 高风险 ' + fmtInt(rs.high) + ' / 中风险 ' + fmtInt(rs.mid) +
        ' · 风险公告 ' + fmtInt(rs.items) + ' 条';
    }
    if (page === 'events') {
      const evs = Array.isArray(d.events) ? d.events : [];
      const stockCount = evs.reduce(function (n, ev) { return n + ((ev.stocks || []).length); }, 0);
      return '事件 <b>' + fmtInt(evs.length) + ' 条</b> — 覆盖 ' + fmtInt(stockCount) + ' 只涨停股 · 主线 ' + esc(mainline.name);
    }
    return '快捷键 <b>1-9</b> 切换 · <b>/</b> 搜索 · <b>R</b> 刷新 · 状态条与卡片均可点击/折叠';
  }

  function v4StatusRender() {
    const df = document.createDocumentFragment();
    const d = v4Data();
    const stage = v4Stage();
    const b = v4Breadth();
    const parts = v4ReviewParts();
    const mainline = v4Mainline();
    const maxBoard = toNum((d.ladder || {}).max_boards);
    const set = function (id, value, sub, cls) {
      const valEl = $(id);
      if (valEl) valEl.textContent = value;
      const item = valEl && valEl.closest('.status-item');
      if (item) {
        item.classList.remove('si-up', 'si-down', 'si-zone-hot', 'si-zone-boom', 'si-zone-chaos', 'si-zone-dry');
        if (cls) item.classList.add(cls);
        if (sub != null) {
          const subEl = item.querySelector('.si-sub');
          if (subEl) { subEl.textContent = sub; subEl.hidden = !sub; }
        }
      }
    };
    // 日期 + 生成时间
    const dateEl = $('status-date');
    if (dateEl) dateEl.textContent = d.date || '--';
    const genEl = $('status-gen');
    if (genEl) {
      const gen = String(d.generated_at || '');
      const m = gen.match(/T(\d{2}:\d{2})/);
      genEl.textContent = m ? '生成 ' + m[1] : (d.generated_at || '--');
    }
    set('status-stage', v4StageValue(), '', '');
    const stageItem = $('status-stage') && $('status-stage').closest ? $('status-stage').closest('.status-item') : null;
    if (stageItem) {
      stageItem.title = '情绪节点：' + (stage.label || '--') + '（0=冰点分档；分数 ' + (stage.score == null ? '--' : stage.score) + '）' +
        (Array.isArray(stage.reasons) && stage.reasons.length ? ' — ' + stage.reasons.join('；') : '');
    }
    const ztEl = $('status-zt');
    if (ztEl) ztEl.textContent = fmtInt(b.zt);
    const dtEl = $('status-dt');
    if (dtEl) dtEl.textContent = fmtInt(b.dt);
    const ztDtItem = ztEl && ztEl.closest ? ztEl.closest('.status-item') : null;
    if (ztDtItem) ztDtItem.classList.remove('si-up', 'si-down');
    set('status-amount', v4AmountText(), (parts.zone.code || '--') + ' · ' + (parts.trend || '--'), v4ZoneClass(parts.zone.code));
    set('status-maxboard', maxBoard == null ? '--' : fmtInt(maxBoard) + ' 板', '');
    const mbItem = $('status-maxboard') && $('status-maxboard').closest ? $('status-maxboard').closest('.status-item') : null;
    if (mbItem) mbItem.title = '最高连板 ' + (maxBoard == null ? '--' : fmtInt(maxBoard) + ' 板') + ' → 复盘第⑦步';
    const mainEl = $('status-mainline');
    if (mainEl) mainEl.textContent = mainline.name;
    const mainSub = $('status-mainline-sub');
    if (mainSub) {
      const basis = mainline.source === 'strength' ? ' · 强度口径' : '';
      mainSub.textContent = mainline.name === '--'
        ? '暂无主线'
        : (mainline.count != null ? '涨停 ' + fmtInt(mainline.count) + ' 家' + basis : '涨停家数口径' + basis);
    }
    const mainItem = mainEl && mainEl.closest ? mainEl.closest('.status-item') : null;
    if (mainItem) mainItem.title = '主线（' + (mainline.source === 'strength' ? '强度口径回退' : '涨停家数口径') + '）→ 题材页';
  }

  function v4SyncNav(page) {
    const meta = V4_PAGE_META[page] || V4_PAGE_META.overview;
    Array.prototype.forEach.call(document.querySelectorAll('.rail-item[data-page]'), function (item) {
      const active = item.dataset.page === page;
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    const nameEl = $('h-current-name');
    if (nameEl) nameEl.textContent = meta.name;
    const subEl = $('h-current-sub');
    if (subEl) subEl.textContent = meta.sub;
  }

  function v4EnsurePageHead(page) {
    const pageEl = document.getElementById('page-' + page);
    if (!pageEl) return null;
    const meta = V4_PAGE_META[page] || { name: page, sub: '', related: 'overview' };
    let head = pageEl.querySelector(':scope > .page-head');
    if (!head) {
      head = document.createElement('div');
      head.className = 'page-head';
      head.innerHTML = '<div><h2>' + esc(meta.name) + '</h2><p></p></div>';
      pageEl.insertBefore(head, pageEl.firstChild);
    }
    const titleEl = head.querySelector('h2');
    if (titleEl) titleEl.textContent = meta.name;
    const p = head.querySelector('p');
    if (p && !p.querySelector('.page-conclusion')) {
      const conclusion = document.createElement('span');
      conclusion.className = 'page-conclusion';
      p.appendChild(conclusion);
    }
    let actions = head.querySelector('.page-actions');
    if (!actions) {
      actions = document.createElement('div');
      actions.className = 'page-actions';
      actions.innerHTML = '<button type="button" class="pa-btn" data-v4-act="expand">展开全部</button>' +
        '<button type="button" class="pa-btn" data-v4-act="collapse">收起全部</button>' +
        (meta.related ? '<a class="pa-btn pa-link" href="#/' + esc(meta.related) + '">相关跳转 →</a>' : '');
      head.appendChild(actions);
    }
    return head;
  }

  function v4UpdatePageHeads() {
    Object.keys(V4_PAGE_META).forEach(function (page) {
      const head = v4EnsurePageHead(page);
      if (!head) return;
      const conc = head.querySelector('.page-conclusion');
      if (conc) conc.innerHTML = safeHTML(v4Conclusion(page));
    });
  }

  function safeHTML(html) { return html; }

  function v4PanelDefaultCollapsed(card) {
    if (!card) return false;
    if (card.classList.contains('ov-trend')) return false;
    if (card.dataset.page === 'overview' || (card.closest && card.closest('.page') && card.closest('.page').dataset.page === 'overview')) {
      const keep = { 'ov-market': 1, 'panel-theme-pulse': 1, 'panel-core': 1 };
      if (card.classList.contains('ov-market') || card.classList.contains('ov-pulse')) return false;
      if (card.id && keep[card.id]) return false;
      return true;
    }
    return false;
  }

  function v4CardKey(card, page, index) {
    if (card.id) return 'panel:' + card.id;
    if (card.classList.contains('review-card')) return 'review:' + (card.dataset.stepIndex || index);
    return 'panel:' + page + ':' + index;
  }

  function v4SetCollapsed(card, key, collapsed, btn) {
    state.v4Collapsed[key] = collapsed;
    card.classList.toggle('v4-collapsed', collapsed);
    if (btn) {
      btn.textContent = collapsed ? '展开 ▾' : '收起 ▴';
      btn.setAttribute('aria-expanded', String(!collapsed));
    }
    // 折叠卡展开后重算/初始化图表（ECharts 需要可见容器）
    if (!collapsed) {
      if (typeof initReviewBreadthChart === 'function') setTimeout(initReviewBreadthChart, 60);
      if (typeof initReviewTrendsChart === 'function') setTimeout(initReviewTrendsChart, 80);
      if (typeof initThemeTempChart === 'function') setTimeout(initThemeTempChart, 80);
      if (typeof initOverviewTrendsCharts === 'function') setTimeout(initOverviewTrendsCharts, 60);
    }
  }

  function v4AddPanelToggles() {
    Array.prototype.forEach.call(document.querySelectorAll('.page .panel:not(.panel-fold):not(.panel-news), .page .review-card, .page .event-card'), function (card, index) {
      const pageEl = card.closest('.page');
      const page = pageEl ? pageEl.dataset.page : 'overview';
      let head = card.querySelector(':scope > .panel-head') || card.querySelector(':scope > .review-card-head') || card.querySelector(':scope > .event-card-head');
      if (!head) return;
      let body = card.querySelector(':scope > .panel-body') || card.querySelector(':scope > .ov-core-body');
      if (!body && card.classList.contains('event-card')) body = card;
      if (!body) {
        const kids = Array.prototype.slice.call(card.children);
        body = kids.filter(function (el) { return el !== head && !el.classList.contains('panel-head'); })[0] || null;
      }
      if (!body) return;
      if (!body.id) body.id = 'v4-body-' + page + '-' + index;
      let btn = head.querySelector('.v4-toggle');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v4-toggle';
        btn.setAttribute('aria-controls', body.id);
        head.appendChild(btn);
        btn.addEventListener('click', function (event) {
          event.stopPropagation();
          const key = btn.dataset.key;
          v4SetCollapsed(card, key, !card.classList.contains('v4-collapsed'), btn);
        });
      }
      const key = v4CardKey(card, page, index);
      btn.dataset.key = key;
      const defaultCollapsed = card.classList.contains('review-card')
        ? Number(card.dataset.stepIndex || 99) > 3
        : v4PanelDefaultCollapsed(card);
      const collapsed = state.v4Collapsed[key] !== undefined ? !!state.v4Collapsed[key] : defaultCollapsed;
      if (card.classList.contains('review-card') && !card.querySelector('.rv-collapsed-hint')) {
        const hint = document.createElement('div');
        hint.className = 'rv-collapsed-hint';
        hint.textContent = '已收起 · 展开查看第 ' + (Number(card.dataset.stepIndex || 0) || '') + ' 步完整内容';
        card.appendChild(hint);
      }
      v4SetCollapsed(card, key, collapsed, btn);
    });
  }

  function v4AddFamilyToggles() {
    Array.prototype.forEach.call(document.querySelectorAll('#core-themes-body .core-family-group'), function (card) {
      const head = card.querySelector('.cfg-head');
      if (!head) return;
      const family = card.dataset.family || ('family-' + Math.random().toString(36).slice(2, 7));
      const key = 'family:' + family;
      let btn = head.querySelector('.cfg-toggle');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cfg-toggle';
        head.appendChild(btn);
        btn.addEventListener('click', function (event) {
          event.stopPropagation();
          const collapsed = !card.classList.contains('family-collapsed');
          state.v4Collapsed[key] = collapsed;
          card.classList.toggle('family-collapsed', collapsed);
          btn.textContent = collapsed ? '展开全部 ▾' : '收起 ▴';
        });
      }
      if (!card.querySelector('.cfg-collapsed-note')) {
        const note = document.createElement('div');
        note.className = 'cfg-collapsed-note';
        note.textContent = '已收起 · 显示前 3 只核心股，点击展开全部核心 / 归位个股 / 边缘杂毛；点击股票名可跳明细';
        card.appendChild(note);
      }
      const collapsed = state.v4Collapsed[key] !== undefined ? !!state.v4Collapsed[key] : true;
      state.v4Collapsed[key] = collapsed;
      card.classList.toggle('family-collapsed', collapsed);
      btn.textContent = collapsed ? '展开全部 ▾' : '收起 ▴';
    });
  }

  function v4MoreButton(kind, page, count, all, index) {
    const collapseText = kind === 'table' ? '收起（前 5 行）' : '收起（前 ' + (kind === 'risk' ? 5 : kind === 'events' ? 5 : 10) + ' 条）';
    return '<div class="v4-more-row"><button type="button" class="v4-more-btn" data-v4-more="' + esc(kind) + '" data-v4-page="' + esc(page) + '" data-count="' + count + '"' +
      (index != null ? ' data-v4-table="' + esc(index) + '"' : '') + '>' +
      (all ? collapseText : '显示全部 (' + fmtInt(count) + ')') + '</button></div>';
  }

  function v4ApplyListLimit(selector, kind, page, limit, key) {
    const nodes = Array.prototype.slice.call(document.querySelectorAll(selector));
    if (!nodes.length) return;
    const container = nodes[0].parentNode;
    if (!container) return;
    let row = container.querySelector(':scope > .v4-more-row');
    if (nodes.length <= limit) {
      nodes.forEach(function (el) { el.hidden = false; });
      if (row) row.remove();
      return;
    }
    const all = !!state.v4Collapsed[key];
    nodes.forEach(function (el, i) { el.hidden = !all && i >= limit; });
    if (!row) {
      container.insertAdjacentHTML('beforeend', v4MoreButton(kind, page, nodes.length, all));
      row = container.querySelector(':scope > .v4-more-row');
    } else {
      row.outerHTML = v4MoreButton(kind, page, nodes.length, all);
    }
  }

  function v4LimitTables() {
    Array.prototype.forEach.call(document.querySelectorAll('.page.active table'), function (table, ti) {
      const tbody = table.querySelector('tbody');
      if (!tbody) return;
      const rows = Array.prototype.slice.call(tbody.querySelectorAll(':scope > tr'));
      if (rows.length <= 5) return;
      const pageEl = table.closest('.page');
      const page = pageEl ? pageEl.dataset.page : 'detail';
      const key = 'table:' + page + ':' + ti;
      const all = !!state.v4Collapsed[key];
      rows.forEach(function (tr, i) { tr.hidden = !all && i >= 5; });
      const wrap = table.parentNode;
      let row = wrap.querySelector(':scope > .v4-more-row');
      if (!row) {
        wrap.insertAdjacentHTML('beforeend', v4MoreButton('table', page, rows.length, all, ti));
      } else {
        row.outerHTML = v4MoreButton('table', page, rows.length, all, ti);
      }
    });
  }

  function v4AddFootLinks() {
    const links = {
      'panel-ladder': { href: '#/detail', label: '查看全部连板梯队 →' },
      'panel-broken': { href: '#/detail', label: '查看断板明细 →' },
      // panel-core / panel-theme-pulse 已有头部 link-more，不再重复脚注链接
      'panel-rank': { href: '#/detail', label: '查看全部涨停明细 →' },
      'panel-risk-items': { href: '#/detail', label: '按股票查看明细 →' },
      'panel-backtest': { href: '#/signals', label: '查看信号页 →' },
      'panel-hotrank': { href: '#/detail', label: '查看涨停明细 →' },
      'panel-news': { href: '#/events', label: '查看事件页 →' }
    };
    Object.keys(links).forEach(function (id) {
      const card = document.getElementById(id);
      if (!card) return;
      const pageEl = card.closest('.page');
      const page = pageEl ? pageEl.dataset.page : '';
      // 信号页自身的信号面板不加「查看全部信号」
      if (page === 'signals' && id === 'panel-signals') return;
      if (card.querySelector(':scope > .v4-foot-more')) return;
      const foot = document.createElement('div');
      foot.className = 'v4-foot-more';
      foot.innerHTML = '<a href="' + links[id].href + '">' + links[id].label + '</a>';
      card.appendChild(foot);
    });
    const ovSignals = document.querySelector('#page-overview .panel-signals');
    if (ovSignals && !ovSignals.querySelector(':scope > .v4-foot-more')) {
      const foot = document.createElement('div');
      foot.className = 'v4-foot-more';
      foot.innerHTML = '<a href="#/signals">查看全部信号 →</a>';
      ovSignals.appendChild(foot);
    }
  }

  function v4ReviewStepNav() {
    const pageEl = document.getElementById('page-review');
    const stepsEl = document.getElementById('review-steps');
    if (!pageEl || !stepsEl) return;
    const cards = Array.prototype.slice.call(stepsEl.querySelectorAll('.review-card'));
    if (!cards.length) return;
    cards.forEach(function (card, i) {
      card.dataset.stepIndex = String(i + 1);
      card.id = 'review-step-' + (i + 1);
      card.classList.add('review-step-anchor');
    });
    let nav = pageEl.querySelector('.review-stepnav');
    if (!nav) {
      nav = document.createElement('div');
      nav.className = 'review-stepnav';
      nav.id = 'review-stepnav';
      nav.setAttribute('role', 'tablist');
      nav.setAttribute('aria-label', '复盘步骤导航');
      const names = ['指数结构', '市场量能', '涨停温度', '涨跌分布', '题材资金', '候选榜单', '连板梯队', '核心观测'];
      nav.innerHTML = names.map(function (name, i) {
        return '<button type="button" class="rsn-btn" data-step="' + (i + 1) + '" role="tab">' +
          '<span class="rsn-num">' + ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'][i] + '</span>' + esc(name) + '</button>';
      }).join('');
      const head = pageEl.querySelector(':scope > .page-head');
      if (head && head.nextSibling) pageEl.insertBefore(nav, head.nextSibling);
      else pageEl.appendChild(nav);
      nav.addEventListener('click', function (event) {
        const btn = event.target && event.target.closest ? event.target.closest('.rsn-btn') : null;
        if (!btn) return;
        v4JumpStep(Number(btn.dataset.step));
      });
      if (!state.v4SpyBound) {
        state.v4SpyBound = true;
        window.addEventListener('scroll', v4StepSpy, { passive: true });
      }
    }
    v4StepSpy();
    v4UpdatePageHeads();
  }

  function v4JumpStep(step) {
    const card = document.getElementById('review-step-' + step);
    if (!card) return;
    // 展开目标步骤
    const toggle = card.querySelector('.v4-toggle');
    const key = toggle && toggle.dataset.key;
    if (toggle && key && state.v4Collapsed[key] !== false) v4SetCollapsed(card, key, false, toggle);
    try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { card.scrollIntoView(); }
    card.classList.add('review-flash');
    setTimeout(function () { card.classList.remove('review-flash'); }, 900);
    v4SetActiveStep(step);
  }

  function v4StepSpy() {
    const pageEl = document.getElementById('page-review');
    if (!pageEl || !pageEl.classList.contains('active')) return;
    const cards = Array.prototype.slice.call(document.querySelectorAll('#review-steps .review-card'));
    if (!cards.length) return;
    let current = 1;
    const top = 70;
    cards.forEach(function (card, i) {
      const rect = card.getBoundingClientRect();
      if (rect.top <= top + 10) current = i + 1;
    });
    v4SetActiveStep(current);
  }

  function v4SetActiveStep(step) {
    Array.prototype.forEach.call(document.querySelectorAll('#review-stepnav .rsn-btn'), function (btn) {
      btn.classList.toggle('active', Number(btn.dataset.step) === step);
      if (Number(btn.dataset.step) === step) btn.setAttribute('aria-selected', 'true');
      else btn.removeAttribute('aria-selected');
    });
  }

  function v4ToggleAll(page, expand) {
    const pageEl = document.getElementById('page-' + page);
    if (!pageEl) return;
    Array.prototype.forEach.call(pageEl.querySelectorAll('.v4-toggle'), function (btn) {
      const card = btn.closest('.panel, .review-card');
      if (!card || !btn.dataset.key) return;
      v4SetCollapsed(card, btn.dataset.key, !expand, btn);
    });
    Array.prototype.forEach.call(pageEl.querySelectorAll('.cfg-toggle'), function (btn) {
      const card = btn.closest('.core-family-group');
      if (!card) return;
      const family = card.dataset.family || 'family';
      state.v4Collapsed['family:' + family] = !expand;
      card.classList.toggle('family-collapsed', !expand);
      btn.textContent = expand ? '收起 ▴' : '展开全部 ▾';
    });
  }

  function v4MoreHandler(btn) {
    const kind = btn.dataset.v4More;
    const page = btn.dataset.v4Page || (state.activePage || 'overview');
    if (kind === 'signals') {
      state.v4Collapsed.signalsList = !state.v4Collapsed.signalsList;
    } else if (kind === 'events') {
      state.v4Collapsed.eventsList = !state.v4Collapsed.eventsList;
    } else if (kind === 'risk') {
      state.v4Collapsed.riskList = !state.v4Collapsed.riskList;
    } else if (kind === 'table') {
      const key = 'table:' + page + ':' + (btn.dataset.v4Table || '0');
      state.v4Collapsed[key] = !state.v4Collapsed[key];
    }
    v4AfterRender();
  }

  function v4AfterRender() {
    if (!state.data) return;
    v4StatusRender();
    v4UpdatePageHeads();
    v4ReviewStepNav();
    if (typeof initReviewBreadthChart === 'function') setTimeout(initReviewBreadthChart, 30);
    if (typeof initReviewTrendsChart === 'function') setTimeout(initReviewTrendsChart, 40);
    if (typeof initThemeTempChart === 'function') setTimeout(initThemeTempChart, 40);
    if (typeof initOverviewTrendsCharts === 'function') setTimeout(initOverviewTrendsCharts, 40);
    v4AddPanelToggles();
    v4AddFamilyToggles();
    v4AddFootLinks();
    v4LimitTables();
    v4ApplyListLimit('#signals-body .signal-list > .signal-card, #signals-body .signal-list > .resonance-card', 'signals', 'signals', 10, 'signalsList');
    v4ApplyListLimit('#events-body > .event-card', 'events', 'events', 5, 'eventsList');
    v4ApplyListLimit('#risk-items-body > .risk-merged', 'risk', 'risk', 5, 'riskList');
    v4SyncNav(state.activePage || 'overview');
  }

  function v4ToggleDrawer(open) {
    const rail = $('side-rail');
    const overlay = $('side-overlay');
    const btn = $('nav-toggle');
    if (!rail) return;
    rail.classList.toggle('open', !!open);
    if (overlay) overlay.hidden = !open;
    if (btn) btn.setAttribute('aria-expanded', String(!!open));
  }

  function v4OpenSignalDrawer(card) {
    const drawer = $('detail-drawer');
    const backdrop = $('drawer-backdrop');
    if (!drawer || !backdrop) return;
    const name = card.dataset.name || ((card.querySelector('.sc-name') || {}).textContent || '').replace(/\s+/g, ' ').trim();
    const code = card.dataset.code || '';
    const kind = card.dataset.kind || '信号';
    const score = card.dataset.score || '';
    const title = $('drawer-title');
    if (title) title.textContent = (name || '信号') + (code ? ' · ' + code : '') + ' · ' + kind;
    const body = $('drawer-body');
    const signalsData = (state.data && state.data.signals) || {};
    const resList = Array.isArray(signalsData.resonance) ? signalsData.resonance : [];
    const resItem = resList.find(function (item) { return item && item.code === code; }) || null;
    const isRes = kind === '共振' || (card.classList && card.classList.contains('resonance'));
    const lines = Array.prototype.slice.call(card.querySelectorAll('.gates .gate, .detail-line .detail-i, .res-levels .res-level, .res-text, .sc-sub'))
      .map(function (el) { return String(el.textContent || '').replace(/\s+/g, ' ').trim(); })
      .filter(Boolean);
    if (body) {
      let dwHTML = '<div class="dw-score"><span>信号评分</span><b>' + esc(score || '—') + '</b><em>' + esc(kind) + '</em></div>';
      if (isRes && resItem) {
        const levels = (resItem.levels && typeof resItem.levels === 'object') ? resItem.levels : {};
        const levelNames = { stock: '个股形态', volume: '量价', sector: '板块', market: '大盘' };
        const stateText = { green: '通过', yellow: '存疑', red: '不通过', gray: '待确认' };
        const levelHTML = ['stock', 'volume', 'sector', 'market'].map(function (key) {
          const st = STATUSES.indexOf(levels[key]) >= 0 ? levels[key] : 'gray';
          return '<div class="dw-level ' + st + '"><span class="dw-level-name">' + esc(levelNames[key] || (RES_LABELS && RES_LABELS[key]) || key) + '</span>' +
            '<span class="dw-level-state">' + esc(stateText[st] || st) + '</span></div>';
        }).join('');
        dwHTML += '<div class="dw-section"><div class="dw-section-title">四层共振分项</div><div class="dw-levels">' + levelHTML + '</div></div>';
        if (resItem.text) dwHTML += '<div class="dw-line dw-text">' + esc(resItem.text) + '</div>';
        if (resItem.scores && typeof resItem.scores === 'object') {
          const scoreBits = Object.keys(resItem.scores).map(function (key) {
            const val = resItem.scores[key];
            if (val == null || typeof val === 'object') return '';
            const num = toNum(val);
            return '<span class="dw-chip">' + esc(key) + ' <b>' + esc(num == null ? String(val) : String(Math.round(num * 10) / 10)) + '</b></span>';
          }).filter(Boolean).join('');
          if (scoreBits) dwHTML += '<div class="dw-section"><div class="dw-section-title">分项评分</div><div class="dw-chips">' + scoreBits + '</div></div>';
        }
        const resGates = Array.isArray(resItem.gates) ? resItem.gates : [];
        if (resGates.length) {
          const gateHTML = resGates.map(function (gate) {
            const st = STATUSES.indexOf(gate && gate.status) >= 0 ? gate.status : 'gray';
            return '<div class="dw-gate ' + st + '"><span class="gate-dot"></span><span class="gate-label">' + esc((gate && (gate.label || gate.key)) || '闸') + '</span>' +
              '<span class="dw-gate-text">' + esc((gate && gate.text) || '—') + '</span></div>';
          }).join('');
          dwHTML += '<div class="dw-section"><div class="dw-section-title">门闸明细</div><div class="dw-gates">' + gateHTML + '</div></div>';
        }
        dwHTML += '<div class="dw-hint">四层共振：个股形态 / 量价 / 板块 / 大盘；信号为盘后扫描结果，仅供复盘参考；点击下方按钮在涨停明细中筛选该股。</div>';
      } else {
        dwHTML += lines.map(function (line) { return '<div class="dw-line">' + esc(line) + '</div>'; }).join('') +
          '<div class="dw-hint">信号为盘后扫描结果，仅供复盘参考；点击下方按钮在涨停明细中筛选该股。</div>';
      }
      body.innerHTML = dwHTML;
    }
    drawer.dataset.code = code;
    drawer.dataset.name = name;
    drawer.hidden = false;
    backdrop.hidden = false;
    document.body.classList.add('drawer-open');
    const closeBtn = $('drawer-close');
    if (closeBtn && closeBtn.focus) closeBtn.focus();
  }

  function v4CloseSignalDrawer() {
    const drawer = $('detail-drawer');
    const backdrop = $('drawer-backdrop');
    if (drawer) drawer.hidden = true;
    if (backdrop) backdrop.hidden = true;
    document.body.classList.remove('drawer-open');
  }

  function v4InitShell() {
    if (state.v4Init) return;
    state.v4Init = true;
    state.v4Collapsed = state.v4Collapsed || {};
    const navToggle = $('nav-toggle');
    if (navToggle) {
      navToggle.addEventListener('click', function () { v4ToggleDrawer(!document.getElementById('side-rail').classList.contains('open')); });
    }
    const overlay = $('side-overlay');
    if (overlay) overlay.addEventListener('click', function () { v4ToggleDrawer(false); });
    Array.prototype.forEach.call(document.querySelectorAll('.rail-item[data-page]'), function (item) {
      item.addEventListener('click', function () {
        v4ToggleDrawer(false);
        const target = item.dataset.page || '';
        if (target && target === state.activePage && typeof clearJumpFilters === 'function' && clearJumpFilters() && state.data) {
          if (target === 'detail') safe('明细筛选刷新', function () { renderDetail(); });
          if (target === 'themes') safe('题材榜刷新', function () { renderThemeRating(); });
        }
      });
    });
    const railRefresh = $('rail-refresh');
    if (railRefresh) railRefresh.addEventListener('click', function () { v4ToggleDrawer(false); startRefresh(); });
    window.addEventListener('hashchange', function () { v4ToggleDrawer(false); });
    const drawerClose = $('drawer-close');
    if (drawerClose) drawerClose.addEventListener('click', v4CloseSignalDrawer);
    const drawerBackdrop = $('drawer-backdrop');
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', v4CloseSignalDrawer);
    const drawerGoto = $('drawer-goto');
    if (drawerGoto) drawerGoto.addEventListener('click', function () {
      const drawer = $('detail-drawer');
      if (!drawer) return;
      const code = drawer.dataset.code;
      const name = drawer.dataset.name;
      v4CloseSignalDrawer();
      filterDetailByStock(code, name);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        v4CloseSignalDrawer();
        v4ToggleDrawer(false);
        if (typeof globalSearchClose === 'function') globalSearchClose();
        const si = $('global-search-input');
        if (si) { si.value = ''; state.searchQuery = ''; }
        if (state.checksOpen) {
          state.checksOpen = false;
          if (typeof renderChecks === 'function') renderChecks();
        }
      }
    });
    document.addEventListener('click', function (event) {
      const more = event.target && event.target.closest ? event.target.closest('[data-v4-more]') : null;
      if (more) { event.preventDefault(); v4MoreHandler(more); return; }
      const act = event.target && event.target.closest ? event.target.closest('[data-v4-act]') : null;
      if (act) {
        event.preventDefault();
        v4ToggleAll(state.activePage || 'overview', act.dataset.v4Act === 'expand');
        return;
      }
      const status = event.target && event.target.closest ? event.target.closest('[data-jump]') : null;
      if (status) {
        const page = status.dataset.jump || 'overview';
        activatePage(page);
        const anchor = status.dataset.anchor;
        if (anchor) {
          setTimeout(function () {
            const target = document.getElementById(anchor);
            if (target) {
              const toggle = target.querySelector('.v4-toggle');
              if (toggle && toggle.dataset.key && state.v4Collapsed[toggle.dataset.key] !== false) v4SetCollapsed(target, toggle.dataset.key, false, toggle);
              target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }, 220);
        }
        return;
      }
      // 任意交互后延迟重算折叠/密度（筛选、切换、渲染后）
      clearTimeout(state.v4Timer);
      state.v4Timer = setTimeout(v4AfterRender, 120);
    });
    v4StatusRender();
    v4SyncNav(state.activePage || 'overview');
  }

  function bindEvents() {
    if (typeof v4InitShell === 'function') v4InitShell();
    $('detail-body').addEventListener('click', function (event) {
      const th = event.target.closest ? event.target.closest('th[data-key]') : null;
      if (!th) return;
      const key = th.dataset.key;
      const column = detailColumns().find(function (col) { return col.key === key; });
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortKey = key;
        state.sortDir = column && column.type === 'text' ? 'asc' : 'desc';
      }
      renderDetail();
    });

    $('detail-search').addEventListener('input', debounce(function (event) {
      state.search = event.target.value || '';
      renderDetail();
    }, 120));

    $('detail-sector').addEventListener('change', function (event) {
      state.sector = event.target.value || '';
      syncSectorHighlight();
      renderDetail();
    });

    $('detail-boards').addEventListener('change', function (event) {
      state.boards = event.target.value || '';
      renderDetail();
    });

    $('detail-reset').addEventListener('click', function () {
      state.search = '';
      state.sector = '';
      state.boards = '';
      state.themeFilter = null;
      state.riskOnly = false;
      state.detailCoreOnly = false;
      state.sortKey = 'consecutive';
      state.sortDir = 'desc';
      const riskOnlyEl = $('detail-risk-only');
      if (riskOnlyEl) riskOnlyEl.checked = false;
      const coreOnlyEl = $('detail-core-only');
      if (coreOnlyEl) coreOnlyEl.checked = false;
      $('detail-search').value = '';
      $('detail-sector').value = '';
      $('detail-boards').value = '';
      syncSectorHighlight();
      renderDetail();
    });

    $('refresh-btn').addEventListener('click', function () {
      if (state.refreshApiOk) { startRefresh(); } else { reloadStaticData(); }
    });

    $('refresh-log-toggle').addEventListener('click', function () {
      state.refreshLogOpen = !state.refreshLogOpen;
      const toggle = $('refresh-log-toggle');
      const logEl = $('refresh-log');
      if (toggle) toggle.textContent = state.refreshLogOpen ? '日志 ▴' : '日志 ▾';
      if (logEl) {
        logEl.hidden = !state.refreshLogOpen;
        if (state.refreshLogOpen && state.refreshStatus && state.refreshStatus.log_tail) {
          logEl.textContent = state.refreshStatus.log_tail;
        }
      }
    });

    $('news-ab-only').addEventListener('change', function (event) {
      state.newsAbOnly = !!(event && event.target && event.target.checked);
      renderNews();
    });

    $('news-collapse').addEventListener('click', function () {
      state.newsCollapsed = !state.newsCollapsed;
      renderNews();
    });

    window.addEventListener('hashchange', function () {
      // 同一页面内的 hash 同步（跳转筛选/题材聚焦）不清理一次性筛选；跨页切换才清理
      const page = hashPage();
      activatePage(page, { keepFilter: page === state.activePage });
    });

    const lhbViewTabs = $('lhb-view-tabs');
    if (lhbViewTabs) {
      lhbViewTabs.addEventListener('click', function (event) {
        const btn = event.target && event.target.closest ? event.target.closest('.lhb-view-tab') : null;
        if (!btn || !btn.dataset.view) return;
        state.lhbView = btn.dataset.view === 'stats' ? 'stats' : 'today';
        renderLhb();
      });
    }

    const coreViewSwitch = $('core-view-switch');
    if (coreViewSwitch) {
      coreViewSwitch.addEventListener('click', function (event) {
        const btn = event.target && event.target.closest ? event.target.closest('.core-view-btn') : null;
        if (!btn || btn.disabled || !btn.dataset.view) return;
        state.coreThemesView = btn.dataset.view === 'theme' ? 'theme' : 'family';
        setUiPref('coreThemesView', state.coreThemesView);
        renderCoreThemes();
      });
    }

    const riskBadge = $('risk-badge');
    if (riskBadge) {
      riskBadge.addEventListener('click', function () { activatePage('risk'); });
    }

    const searchInput = $('global-search-input');
    const searchBox = $('global-search-results');
    if (searchInput && searchBox) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = searchInput.value || '';
        globalSearchRender();
      });
      searchInput.addEventListener('focus', function () {
        if (!searchInput.value) return;
        state.searchQuery = searchInput.value;
        globalSearchRender();
      });
      searchInput.addEventListener('keydown', function (event) {
        const key = event.key;
        if (key === 'ArrowDown') { event.preventDefault(); globalSearchMove(1); return; }
        if (key === 'ArrowUp') { event.preventDefault(); globalSearchMove(-1); return; }
        if (key === 'Enter') {
          event.preventDefault();
          const items = state.searchItems || [];
          const active = state.searchActive >= 0 ? state.searchActive : 0;
          if (items[active]) globalSearchSelect(items[active]);
          return;
        }
        if (key === 'Escape') {
          event.preventDefault();
          globalSearchClose();
          searchInput.blur();
        }
      });
      document.addEventListener('click', function (event) {
        const container = $('global-search');
        if (!container) return;
        if (event.target === searchInput) return;
        if (container.contains && event.target && !container.contains(event.target)) globalSearchClose();
      });
    }

    const ratingTabs = $('theme-rating-tabs');
    if (ratingTabs) {
      ratingTabs.addEventListener('click', function (event) {
        const btn = event.target && event.target.closest ? event.target.closest('.rating-tab') : null;
        if (!btn || !btn.dataset.kind) return;
        state.ratingKind = btn.dataset.kind === 'industry' ? 'industry' : 'theme';
        setUiPref('ratingKind', state.ratingKind);
        renderThemeRating();
      });
    }

    const signalsCoreToggle = $('signals-core-only');
    if (signalsCoreToggle) {
      signalsCoreToggle.addEventListener('change', function (event) {
        state.signalsCoreOnly = !!(event && event.target && event.target.checked);
        setUiPref('signalsCoreOnly', state.signalsCoreOnly);
        state.signalTabTouched = false;
        renderSignals(state.data ? state.data.signals : {});
      });
    }

    const detailCoreToggle = $('detail-core-only');
    if (detailCoreToggle) {
      detailCoreToggle.addEventListener('change', function (event) {
        state.detailCoreOnly = !!(event && event.target && event.target.checked);
        renderDetail();
      });
    }

    const riskOnlyToggle = $('detail-risk-only');
    if (riskOnlyToggle) {
      riskOnlyToggle.addEventListener('change', function (event) {
        state.riskOnly = !!(event && event.target && event.target.checked);
        renderDetail();
      });
    }

    const moreToggle = $('detail-more-fields');
    if (moreToggle) {
      moreToggle.addEventListener('change', function (event) {
        state.moreFields = !!(event && event.target && event.target.checked);
        setUiPref('moreFields', state.moreFields);
        renderDetail();
      });
    }

    const amountFold = $('amount-fold');
    if (amountFold) {
      amountFold.addEventListener('toggle', function () {
        setUiPref('amountFoldOpen', amountFold.open);
      });
    }

    document.addEventListener('keydown', function (event) {
      const tag = event.target && event.target.tagName ? String(event.target.tagName).toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      const key = event.key;
      if (key === '/') {
        event.preventDefault();
        const searchInput = $('global-search-input');
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
        return;
      }
      if (key >= '1' && key <= '9') {
        event.preventDefault();
        const page = PAGES[Number(key) - 1];
        if (page) {
          window.location.hash = '#/' + page;
          activatePage(page);
        }
        return;
      }
      if (key === '?' || (key === 'h' && event.shiftKey)) {
        event.preventDefault();
        window.location.hash = '#/help';
        activatePage('help');
        return;
      }
      if (key === 'r' || key === 'R') {
        event.preventDefault();
        startRefresh();
      }
    });

    $('check-badge').addEventListener('click', function () { toggleChecks(); });

    $('news-body').addEventListener('click', function (event) {
      const target = event.target;
      const subjectBtn = target && target.closest ? target.closest('.news-subject') : null;
      if (subjectBtn) {
        filterDetailByKeyword(subjectBtn.dataset.subject, '题材');
        return;
      }
      const stockBtn = target && target.closest ? target.closest('.news-stock') : null;
      if (stockBtn) {
        filterDetailByStock(stockBtn.dataset.stockCode, stockBtn.dataset.stockName);
      }
    });

    $('auction-toggle').addEventListener('click', function () {
      setAuctionOpen(!state.auctionOpen);
    });

    $('date-select').addEventListener('change', function (event) {
      const value = event.target.value || 'latest';
      const previous = state.currentDate;
      loadDashboard(value).catch(function (err) {
        event.target.value = previous;
        showError(err.message);
      });
    });

    window.addEventListener('resize', debounce(function () {
      // 仅对可见容器 resize；隐藏页/折叠卡不参与，避免 ECharts 在 0 宽下丢失 canvas（恢复时由展开/切页钩子重建）
      const resizeIfVisible = function (chart) {
        if (!chart) return;
        try {
          const dom = chart.getDom ? chart.getDom() : null;
          if (dom && dom.offsetParent !== null && dom.clientWidth > 0) chart.resize();
        } catch (err) { /* 忽略 resize 异常 */ }
      };
      resizeIfVisible(state.chart);
      resizeIfVisible(state.reviewBreadthChart);
      resizeIfVisible(state.reviewTrendsChart);
      resizeIfVisible(state.themeTempChart);
      resizeIfVisible(state.ovSentimentTrendChart);
      resizeIfVisible(state.ovVolumeTrendChart);
    }, 150));

    window.addEventListener('error', function (event) {
      console.error('[ashare] 脚本异常：', event.error || event.message);
      showError('页面脚本异常：' + (event.message || '未知错误'));
    });

    window.addEventListener('unhandledrejection', function (event) {
      const reason = event.reason;
      console.error('[ashare] 未处理的异步异常：', reason);
      showError('异步请求异常：' + (reason && reason.message ? reason.message : String(reason || '未知错误')));
    });
  }

  /* ============================================================
   * 24. v3.0 交互增强（视觉层之外的轻量行为）
   *   1) 桌面端粘性头部的 elevation 状态
   *   2) 一级 Tab 键盘导航（←/→/Home/End）+ 当前 Tab 自动滚入视野
   *   3) 点击已激活 Tab 安静回到顶部（不改变 hash 路由语义）
   * ============================================================ */
  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (err) {
      return false;
    }
  }

  function activeTabScrollIntoView() {
    const tabs = document.querySelector('.page-tabs');
    const active = tabs ? tabs.querySelector('.page-tab.active') : null;
    if (!tabs || !active) return;
    if (tabs.scrollWidth <= tabs.clientWidth + 2) return;
    const left = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
    if (typeof tabs.scrollTo === 'function') {
      tabs.scrollTo({ left: Math.max(0, left), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    } else {
      tabs.scrollLeft = Math.max(0, left);
    }
  }

  function initV3Interactions() {
    /* 1) 粘性头部：滚动后加一点层级阴影，避免与内容糊在一起 */
    const header = document.querySelector('.app-header');
    if (header) {
      let ticking = false;
      const syncHeader = function () {
        header.classList.toggle('is-stuck', window.scrollY > 6);
        ticking = false;
      };
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(syncHeader);
      }, { passive: true });
      syncHeader();
    }

    /* 2) 一级 Tab 键盘导航：遵循 ARIA tabs 的箭头键习惯 */
    const tabList = document.querySelector('.page-tabs');
    if (tabList) {
      const tabs = Array.prototype.slice.call(tabList.querySelectorAll('.page-tab'));
      tabList.addEventListener('keydown', function (event) {
        const key = event.key;
        if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return;
        const current = tabs.indexOf(document.activeElement);
        if (current < 0) return;
        event.preventDefault();
        let next = current;
        if (key === 'ArrowRight') next = (current + 1) % tabs.length;
        if (key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
        if (key === 'Home') next = 0;
        if (key === 'End') next = tabs.length - 1;
        const target = tabs[next];
        if (!target) return;
        target.focus();
        if (target.dataset.page) {
          if (hashPage() !== target.dataset.page) window.location.hash = '#/' + target.dataset.page;
          activatePage(target.dataset.page);
        }
      });
      tabList.addEventListener('click', function (event) {
        const tab = event.target && event.target.closest ? event.target.closest('.page-tab') : null;
        if (!tab || !tab.classList.contains('active')) return;
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      });
    }

    /* 3) 页面切换后把当前 Tab 滚进可视区（移动端 Tab 横向滚动） */
    window.addEventListener('hashchange', function () {
      window.requestAnimationFrame(activeTabScrollIntoView);
    });
    window.requestAnimationFrame(activeTabScrollIntoView);
  }

  /* ============================================================
   * 25. 启动
   * ============================================================ */
  async function init() {
    state.currentDate = 'latest';
    state.moreFields = uiPref('moreFields', false) === true;
    state.ratingKind = uiPref('ratingKind', 'theme') === 'industry' ? 'industry' : 'theme';
    state.signalsCoreOnly = uiPref('signalsCoreOnly', true) !== false;
    state.coreThemesView = uiPref('coreThemesView', 'family') === 'theme' ? 'theme' : 'family';
    const moreToggleEl = $('detail-more-fields');
    if (moreToggleEl) moreToggleEl.checked = state.moreFields;
    const amountFoldEl = $('amount-fold');
    if (amountFoldEl) amountFoldEl.open = uiPref('amountFoldOpen', true) !== false;
    state.auctionOpen = uiPref('auctionOpen', false) === true;
    activatePage(hashPage(), { noScroll: true });
    bindEvents();
    initV3Interactions();
    initRefresh();
    const extrasPromise = loadExtras().catch(function (err) {
      state.extrasLoaded = true;
      console.error('[ashare] P1 扩展数据加载失败：', err);
      safe('盘前竞价', renderAuction);
      safe('后验统计', renderBacktest);
    });
    try {
      await loadDashboard('latest');
    } catch (err) {
      console.error('[ashare] 数据加载失败：', err);
      showError(err.message || String(err));
    }
    try {
      await extrasPromise;
    } catch (err) {
      /* 扩展数据失败不阻塞主看板 */
    }
    try {
      await loadDates();
    } catch (err) {
      /* 日期回看不可用不阻塞主流程 */
    }
  }

  init();
})();

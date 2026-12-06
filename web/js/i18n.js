/* 中英文案。占位符写成 {name}。 */

const zh = {
  "nav.discover": "发现", "nav.style": "我的风格", "nav.list": "清单", "nav.settings": "设置",
  "common.back": "返回", "common.next": "下一步", "common.close": "关闭", "common.edit": "修改", "common.undo": "撤销",
  "common.nothingToUndo": "没有可以撤销的了", "common.error": "出了点问题，再试一次",
  "boot.failTitle": "衣服没有加载出来", "boot.failText": "可能是网络不稳定。检查一下网络，再试一次。", "boot.retry": "重新加载",

  "vote.nope": "不要", "vote.meh": "一般", "vote.like": "喜欢", "vote.superlike": "心动", "vote.saved": "已标记为「{v}」",
  "reason.collar": "领型", "reason.fabric": "面料", "reason.color": "颜色", "reason.fit": "版型", "reason.price": "价格", "reason.vibe": "整体感觉",
  "price.onsite": "价格见官网", "price.oos": "缺货",
  "line.men": "男装", "line.women": "女装",
  "budget.b100": "100 € 以内", "budget.b200": "100–200 €", "budget.b400": "200–400 €", "budget.any": "不限",
  "slot.all": "全部", "slot.outer": "外套", "slot.knit": "针织", "slot.tops": "衬衫 / T 恤", "slot.bottoms": "裤装", "slot.dress": "连衣裙", "slot.other": "其他",
  "dim.category": "品类", "dim.color": "颜色", "dim.collar": "领型", "dim.fabric": "面料", "dim.fit": "版型", "dim.pattern": "图案", "dim.brand": "品牌",
  "theme.system": "跟随系统", "theme.light": "浅色", "theme.dark": "深色",

  "rel.same": "同色", "rel.same.txt": "和 TA 撞了同一个颜色，靠面料和深浅拉开层次。",
  "rel.echo": "呼应", "rel.echo.txt": "和 TA 的颜色是同一个温度，站在一起很干净。",
  "rel.complement": "互补", "rel.complement.txt": "一冷一暖互相衬托，同框最有画面感。",
  "rel.anchor": "压阵", "rel.anchor.txt": "深色压住整体，TA 的浅色会显得更亮。",
  "rel.neutral": "百搭", "rel.neutral.txt": "中性色，和 TA 的哪件都不冲突。",
  "rel.accent": "点缀", "rel.accent.txt": "亮色做点缀，两个人身上只留这一处。",
  "rel.clash": "抢戏", "rel.clash.txt": "两边都很抢眼，建议其中一个人换成中性色。",

  "arche.parisian.name": "巴黎学院派", "arche.parisian.blurb": "翻领、针织和大地色，讲究，但不刻意。",
  "arche.nordic.name": "北欧极简", "arche.nordic.blurb": "黑白灰和干净的线条，少即是多。",
  "arche.workwear.name": "复古工装", "arche.workwear.blurb": "厚实的面料和口袋细节，越穿越有味道。",
  "arche.relaxed.name": "日系松弛", "arche.relaxed.blurb": "宽松、舒服、自然色，看起来毫不费力。",
  "arche.quietlux.name": "低调质感", "arche.quietlux.blurb": "好面料、好剪裁，不需要 logo。",
  "arche.tailored.name": "利落通勤", "arche.tailored.blurb": "线条利落，正式里带一点松弛。",
  "arche.playful.name": "趣味混搭", "arche.playful.blurb": "敢用颜色和图案，穿出好心情。",
  "arche.explorer.name": "自成一派", "arche.explorer.blurb": "你的口味不落俗套，再多看一些，轮廓会更清楚。",
  "arche.learning.name": "还在认识你", "arche.learning.blurb": "多标几件「喜欢」，这里会写出你的风格。",

  "card.eyebrow": "My Style", "card.stats": "看过 {n} 件 · 喜欢 {l} 件", "card.save": "保存风格卡",
  "card.footer": "滑 20 张，读懂你的穿衣审美", "card.rendering": "正在生成图片…", "card.saved": "风格卡已保存到下载文件夹",
  "card.failed": "图片生成失败", "card.shareText": "这是我的穿衣风格卡",

  "ob.hero": "滑 20 张，<br>读懂你的穿衣审美。", "ob.heroSub": "不用注册。看衣服，点喜欢或不要，最后得到一张属于你的风格卡。",
  "ob.how1": "看 20 件衣服，喜欢就右滑", "ob.how2": "得到你的风格卡和色盘", "ob.how3": "每天 10 件新推荐，降价了提醒你",
  "ob.start": "开始", "ob.private": "你的选择只保存在这台设备上，不上传、不需要账号。",
  "ob.qLine": "你想看哪一类？", "ob.lineCount": "{n} 件在架", "ob.soon": "即将上线",
  "ob.qBudget": "一件衣服，你通常愿意花多少？", "ob.budgetHint": "超出预算的会往后排，不会完全看不到。",
  "ob.qPartner": "有一起出门的另一半吗？", "ob.partnerHint": "选 1–3 个 TA 最常穿的颜色。之后每件衣服都会告诉你：你俩站在一起搭不搭。",
  "ob.skip": "跳过",
  "ob.seedTitle": "凭第一眼选", "ob.seedTip": "也可以直接拖动卡片：→ 喜欢 · ← 不要 · ↑ 心动 · ↓ 一般",
  "ob.fewLikesTitle": "好像都不太对？", "ob.fewLikesText": "没关系，不喜欢也是信息。再看 6 件不一样的，会更快找到你的方向。",
  "ob.moreSeeds": "再看 6 件", "ob.revealAnyway": "直接看结果",
  "ob.revealEyebrow": "你的第一张风格卡", "ob.revealTitle": "这是我们看到的你",
  "ob.startBrowsing": "开始看推荐", "ob.revealFine": "看得越多越准。风格卡随时可以在「我的风格」里更新、保存。",

  "disc.today": "今日 {done} / {total}", "disc.cold": "还在认识你：再标几件「喜欢」，这里就会告诉你它为什么像你。",
  "disc.matchTitle": "在全部衣服里，和你口味的契合度", "disc.nearest": "最像你喜欢过的 {name} · {pct}%", "disc.explore": "新方向 · 帮你探索",
  "disc.why": "为什么推给你", "disc.withPartner": "和 TA 同框", "disc.reasons": "打动 / 劝退你的是", "disc.optional": "可选，选了推荐会更准",
  "disc.overBudget": "超出预算", "disc.skip": "跳过",
  "disc.doneTitle": "今天的 10 件看完了", "disc.doneText": "明天会有新的推荐。想继续的话，也可以现在再看 10 件。",
  "disc.more": "再看 10 件", "disc.seeStyle": "看我的风格", "disc.seeList": "看清单", "disc.slotDone": "这一类都看完了", "disc.allSeen": "所有衣服都看过了，明天会上新",

  "style.formulaEmpty": "还在认识你。去「发现」里标几件喜欢，这里会写出你的风格公式。",
  "style.emptyTitle": "还没有你的风格", "style.emptyText": "先去看几件衣服吧。",
  "style.judged": "看过", "style.liked": "喜欢 · 其中心动 {n}", "style.conf": "把握程度",
  "style.confLow": "低 · 再多看看", "style.confMid": "中 · 轮廓已经清楚", "style.confHigh": "高 · 很懂你了",
  "style.confHint": "每多看一件，风格卡都会自动更新。", "style.keepGoing": "继续看",
  "style.sigEyebrow": "Signals", "style.sigTitle": "偏爱与避开", "style.sigText": "不看平均分，而是看你喜欢的衣服里，什么格外多、什么一件都没有。",
  "style.favored": "偏爱", "style.favoredText": "在你喜欢的衣服里格外常见", "style.avoided": "避开", "style.avoidedText": "看过好几件，一件都没喜欢",
  "style.likedOf": "喜欢 {l} / {n}", "style.passedOf": "不要 {d} / {n}", "style.none": "暂时没有", "style.notEnough": "数据还不够",
  "style.duoEyebrow": "Together", "style.duoTitle": "你和 TA 的色盘", "style.duoText": "左边是你喜欢的衣服里最多的三种颜色，右边是 TA 的常穿色。",
  "style.duoEmpty": "加上 TA 常穿的颜色，每件衣服都会告诉你：你俩站在一起搭不搭。", "style.duoAdd": "添加 TA 的颜色",
  "style.you": "你", "style.partner": "TA", "style.duoTip": "同框建议：", "style.duoRule": "两个人全身加起来控制在 3–4 个颜色。",
  "style.dimEyebrow": "By dimension", "style.dimTitle": "分维度看", "style.dimText": "条往右，说明在你喜欢的衣服里占比更高；往左，说明更低。右边的数字是「喜欢 / 看过」。",
  "style.moodTitle": "心动墙", "style.moodText": "你标了喜欢或心动的所有单品。点开可以改主意。", "style.moodEmpty": "还没有喜欢的。",

  "item.open": "去官网看", "item.inList": "已在清单里",

  "list.eyebrow": "Shortlist", "list.title": "清单",
  "list.tab.want": "想买", "list.tab.bought": "已买", "list.tab.skip": "放弃",
  "list.want": "想买", "list.bought": "已买", "list.skip": "放弃",
  "list.empty.want": "还没有想买的。在「发现」里点喜欢，就会出现在这里。", "list.empty.bought": "还没有买过的。", "list.empty.skip": "没有放弃的。",
  "list.total": "想买 {n} 件，合计", "list.dropped": "降价 {pct}%（原 {was}）", "list.checkedAt": "价格更新于 {at}",
  "list.boughtHint": "已买的会算进你的衣橱，以后不会再推几乎一样的款。", "list.boughtToast": "已放进你的衣橱，之后不会再推同款",

  "set.title": "设置", "set.line": "看哪一类", "set.budget": "单件预算", "set.partner": "另一半常穿的颜色", "set.partnerClear": "清除",
  "set.display": "显示", "set.lang": "语言", "set.theme": "主题",
  "set.data": "我的数据", "set.dataHint": "所有记录只存在这台设备的浏览器里。换手机或清理浏览器前，先导出备份。",
  "set.export": "导出备份", "set.import": "导入备份", "set.redo": "重新走一遍引导", "set.wipe": "清空全部记录",
  "set.wipeConfirm": "清空后，你的所有判断、清单和风格卡都会消失，而且无法恢复。确定吗？",
  "set.imported": "备份已导入", "set.importFailed": "这不是一个有效的备份文件",
  "set.about": "关于",
  "set.privacy": "Atelier 不需要账号，也不收集你的任何数据。推荐在你的浏览器里计算；商品信息来自品牌官网的公开页面，点击后跳到官网购买。",
  "set.dataInfo": "当前衣服库 {n} 件 · 更新于 {at}", "set.metrics": "本机统计：开始引导 {s} 次 · 完成 {d} 次 · 风格卡 {c} 次 · 访问 {v} 天",
};

const en = {
  "nav.discover": "Discover", "nav.style": "My style", "nav.list": "Shortlist", "nav.settings": "Settings",
  "common.back": "Back", "common.next": "Next", "common.close": "Close", "common.edit": "Edit", "common.undo": "Undo",
  "common.nothingToUndo": "Nothing to undo", "common.error": "Something went wrong. Try again.",
  "boot.failTitle": "Couldn't load the clothes", "boot.failText": "Your connection may be unstable. Check it and try again.", "boot.retry": "Reload",

  "vote.nope": "Pass", "vote.meh": "Meh", "vote.like": "Like", "vote.superlike": "Love", "vote.saved": "Marked as “{v}”",
  "reason.collar": "Collar", "reason.fabric": "Fabric", "reason.color": "Colour", "reason.fit": "Fit", "reason.price": "Price", "reason.vibe": "Overall feel",
  "price.onsite": "See price on site", "price.oos": "Sold out",
  "line.men": "Menswear", "line.women": "Womenswear",
  "budget.b100": "Under €100", "budget.b200": "€100–200", "budget.b400": "€200–400", "budget.any": "No limit",
  "slot.all": "All", "slot.outer": "Outerwear", "slot.knit": "Knitwear", "slot.tops": "Shirts & tees", "slot.bottoms": "Bottoms", "slot.dress": "Dresses", "slot.other": "Other",
  "dim.category": "Category", "dim.color": "Colour", "dim.collar": "Collar", "dim.fabric": "Fabric", "dim.fit": "Fit", "dim.pattern": "Pattern", "dim.brand": "Brand",
  "theme.system": "System", "theme.light": "Light", "theme.dark": "Dark",

  "rel.same": "Matching", "rel.same.txt": "Same colour as theirs: let texture and shade do the separating.",
  "rel.echo": "Echo", "rel.echo.txt": "Same temperature as their colours, so you look clean side by side.",
  "rel.complement": "Complement", "rel.complement.txt": "One warm, one cool: the most photogenic pairing.",
  "rel.anchor": "Anchor", "rel.anchor.txt": "A dark base that makes their lighter colours pop.",
  "rel.neutral": "Easy", "rel.neutral.txt": "A neutral that works with anything they wear.",
  "rel.accent": "Accent", "rel.accent.txt": "A bright accent — keep it the only one between you.",
  "rel.clash": "Competing", "rel.clash.txt": "Both loud. One of you should switch to a neutral.",

  "arche.parisian.name": "Parisian Prep", "arche.parisian.blurb": "Collars, knits and earthy tones — polished, never trying too hard.",
  "arche.nordic.name": "Nordic Minimal", "arche.nordic.blurb": "Black, white and grey in clean lines. Less is more.",
  "arche.workwear.name": "Heritage Workwear", "arche.workwear.blurb": "Sturdy fabrics and pocket details that get better with wear.",
  "arche.relaxed.name": "Easy Japanese", "arche.relaxed.blurb": "Loose, comfortable, natural colours. Effortless.",
  "arche.quietlux.name": "Quiet Luxury", "arche.quietlux.blurb": "Great fabric, great cut, no logo needed.",
  "arche.tailored.name": "Sharp Tailoring", "arche.tailored.blurb": "Clean lines, formal with a little ease.",
  "arche.playful.name": "Playful Mix", "arche.playful.blurb": "Not afraid of colour and print.",
  "arche.explorer.name": "Your Own Lane", "arche.explorer.blurb": "Your taste doesn't fit a box. A few more picks will sharpen it.",
  "arche.learning.name": "Still learning", "arche.learning.blurb": "Like a few more pieces and your style will appear here.",

  "card.eyebrow": "My Style", "card.stats": "{n} seen · {l} liked", "card.save": "Save style card",
  "card.footer": "20 swipes to read your taste", "card.rendering": "Rendering image…", "card.saved": "Style card saved to Downloads",
  "card.failed": "Couldn't create the image", "card.shareText": "My style card",

  "ob.hero": "20 swipes<br>to read your taste.", "ob.heroSub": "No sign-up. Like or pass on clothes and get a style card that's yours.",
  "ob.how1": "Look at 20 pieces, swipe right on what you like", "ob.how2": "Get your style card and palette", "ob.how3": "10 new picks a day, with price-drop alerts",
  "ob.start": "Start", "ob.private": "Your picks stay on this device. No upload, no account.",
  "ob.qLine": "What are you shopping for?", "ob.lineCount": "{n} pieces", "ob.soon": "Coming soon",
  "ob.qBudget": "How much do you usually spend on one piece?", "ob.budgetHint": "Pieces over budget move down the list — they don't disappear.",
  "ob.qPartner": "Dressing alongside someone?", "ob.partnerHint": "Pick 1–3 colours they wear most. Every piece will then tell you whether you two match.",
  "ob.skip": "Skip",
  "ob.seedTitle": "Go with your gut", "ob.seedTip": "You can also drag the card: → like · ← pass · ↑ love · ↓ meh",
  "ob.fewLikesTitle": "Nothing clicking?", "ob.fewLikesText": "That's useful too. Here are 6 different pieces to find your direction faster.",
  "ob.moreSeeds": "Show 6 more", "ob.revealAnyway": "Show my result",
  "ob.revealEyebrow": "Your first style card", "ob.revealTitle": "Here's what we see",
  "ob.startBrowsing": "See my picks", "ob.revealFine": "It gets sharper the more you look. Update and save it any time in My style.",

  "disc.today": "Today {done} / {total}", "disc.cold": "Still learning: like a few more and this will explain why each piece fits you.",
  "disc.matchTitle": "How well this matches your taste, across everything", "disc.nearest": "Closest to {name}, which you liked · {pct}%", "disc.explore": "New direction · exploring",
  "disc.why": "Why you're seeing this", "disc.withPartner": "With your partner", "disc.reasons": "What won or lost you", "disc.optional": "Optional — sharpens your picks",
  "disc.overBudget": "Over budget", "disc.skip": "Skip",
  "disc.doneTitle": "That's today's 10", "disc.doneText": "New picks tomorrow. Or keep going with 10 more now.",
  "disc.more": "10 more", "disc.seeStyle": "See my style", "disc.seeList": "See shortlist", "disc.slotDone": "You've seen everything in this category", "disc.allSeen": "You've seen everything. New pieces arrive tomorrow.",

  "style.formulaEmpty": "Still learning. Like a few pieces in Discover and your formula will appear here.",
  "style.emptyTitle": "No style yet", "style.emptyText": "Start by looking at a few pieces.",
  "style.judged": "Seen", "style.liked": "Liked · {n} loved", "style.conf": "Confidence",
  "style.confLow": "Low · keep going", "style.confMid": "Medium · the outline is clear", "style.confHigh": "High · we get you",
  "style.confHint": "Your card updates with every piece you rate.", "style.keepGoing": "Keep going",
  "style.sigEyebrow": "Signals", "style.sigTitle": "Favoured and avoided", "style.sigText": "Not averages — what shows up unusually often among your likes, and what never does.",
  "style.favored": "Favoured", "style.favoredText": "Unusually common in what you like", "style.avoided": "Avoided", "style.avoidedText": "Seen several, liked none",
  "style.likedOf": "liked {l} / {n}", "style.passedOf": "passed {d} / {n}", "style.none": "Nothing yet", "style.notEnough": "Not enough data yet",
  "style.duoEyebrow": "Together", "style.duoTitle": "Your palette and theirs", "style.duoText": "Left: the three colours you like most. Right: what they usually wear.",
  "style.duoEmpty": "Add the colours your partner wears and every piece will tell you whether you two match.", "style.duoAdd": "Add their colours",
  "style.you": "You", "style.partner": "Them", "style.duoTip": "Tip: ", "style.duoRule": "Keep both outfits within 3–4 colours in total.",
  "style.dimEyebrow": "By dimension", "style.dimTitle": "Break it down", "style.dimText": "Bars to the right are over-represented in your likes; to the left, under-represented. Numbers show liked / seen.",
  "style.moodTitle": "Moodboard", "style.moodText": "Everything you liked or loved. Tap to change your mind.", "style.moodEmpty": "Nothing liked yet.",

  "item.open": "View on site", "item.inList": "On your shortlist",

  "list.eyebrow": "Shortlist", "list.title": "Shortlist",
  "list.tab.want": "Want", "list.tab.bought": "Bought", "list.tab.skip": "Dropped",
  "list.want": "Want", "list.bought": "Bought", "list.skip": "Drop",
  "list.empty.want": "Nothing yet. Like something in Discover and it lands here.", "list.empty.bought": "Nothing bought yet.", "list.empty.skip": "Nothing dropped.",
  "list.total": "{n} pieces, total", "list.dropped": "Down {pct}% (was {was})", "list.checkedAt": "Prices checked {at}",
  "list.boughtHint": "Bought pieces count as your wardrobe; we won't suggest near-identical ones.", "list.boughtToast": "Added to your wardrobe. No more look-alikes.",

  "set.title": "Settings", "set.line": "Shopping for", "set.budget": "Budget per piece", "set.partner": "Your partner's colours", "set.partnerClear": "Clear",
  "set.display": "Display", "set.lang": "Language", "set.theme": "Theme",
  "set.data": "Your data", "set.dataHint": "Everything lives in this browser only. Export a backup before switching phones or clearing your browser.",
  "set.export": "Export backup", "set.import": "Import backup", "set.redo": "Redo onboarding", "set.wipe": "Erase everything",
  "set.wipeConfirm": "This permanently erases all your ratings, shortlist and style card. It can't be undone. Continue?",
  "set.imported": "Backup imported", "set.importFailed": "That isn't a valid backup file",
  "set.about": "About",
  "set.privacy": "Atelier needs no account and collects none of your data. Recommendations are computed in your browser; product info comes from brands' public pages and links go to their sites.",
  "set.dataInfo": "{n} pieces · updated {at}", "set.metrics": "On this device: onboarding started {s} · finished {d} · style cards {c} · days visited {v}",
};

const S = { zh, en };
let lang = "zh";

export function detectLang() {
  return (navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en";
}
export function setLang(l) {
  lang = S[l] ? l : "zh";
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
}
export const getLang = () => lang;
export function t(key, vars) {
  let s = S[lang][key];
  if (s == null) s = S.zh[key];
  if (s == null) return key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? "" : vars[k]));
  return s;
}

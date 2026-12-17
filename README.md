# 吉他每日练习（gitar-practice）

面向“有业余木吉他基础、开始学拨片、想夯实基本功并逐步过渡到电吉他”的本地练习应用。按《开发说明.md》(v1.0，含 v1.1 修订) 实现：给出每日练习计划、逐步 TAB 曲谱与动作指导，并把科学练习方法（慢速分段、连续 3 次干净、录音回听、间隔与交错复习）做成固定机制，用「自评 + BPM 记录 + 录音回放」追踪进步。

## 运行

环境：Node.js 18+（已在 Node 22 验证）。

```powershell
npm install        # 首次运行
npm run dev        # 开发模式，打开终端提示的本地地址（默认 http://localhost:5173）
npm run build      # 类型检查 + 生产构建到 dist/
npm run preview    # 预览构建产物（默认 http://localhost:4173）
npm test           # 运行单元测试（vitest）
```

也可以直接构建后用任意静态服务器托管 `dist/`。所有数据只保存在当前浏览器的 localStorage 与 IndexedDB 中，不上传服务器、离线可用。

## 功能概览

- **起点评估（首次进入）**：5 题基线问卷 + 可选试弹录音自评；决定 TAB 识谱引导是否出现，并记录为「起点记录」。
- **今日计划**：15 / 30 / 45 分钟三档时长（默认 30）。计划按「热身 → 技术专项 → 应用 / 曲目 → 节奏 · 耳训 → 放松」排序；奇偶日轮换热身与节奏 / 耳训内容；已掌握的内容自动被下一项替换；曲目按 1 / 2 / 4 / 7 / 15 天间隔复习。页首「今日怎么练」方法条一键进入方法页。
- **方法（科学练法）**：5 步练习闭环、6 条核心原则（为什么有效 + 在 App 里怎么用）、15/30/45 分钟时间分配表、6 组常见误区 → 正确做法。
- **练习页**：逐项练习，含目标、动作要点、常见错误、达标标准、**本项练法（按练习类型给出可执行步骤）**、六线谱 TAB（SVG 渲染，含弦名、品位、符干符尾、下拨/上拨箭头、小节号；**整页多行自动折行，完整谱面一次显示，不再有横向滑动窗口**）、本项计时、节拍器（默认自动开启，4 拍预备拍、click / 木鱼音色、**「慢练 N（约 75%）」「回到档位 N」快捷按钮**）、自评（干净 / 稳定 / 放松）、BPM 阶梯与连击、录音自检。
  - 阶梯规则：在当前档位连续 3 次「干净」进阶/掌握；「本次未通过」清零连击、档位不变；节拍器高于当前档位时不计数（慢练不计入干净次数）。
  - 耳训：每组 10 题，答对 8 题及以上掌握。
  - 听力设备不可用或权限被拒时只做行内中文提示，不阻断练习。
- **练习总结**：用时、完成项、今日录音回放、放松提示与今日记录。
- **进度**：连续/累计练习天数、累计练习分钟、BPM 曲线（按日期取当日最高 BPM，红点表示当日出现过未通过）、历史记录、已掌握列表、起点记录。
- **练习库**：38 个练习按 6 个模块分组，可查看全部动作要点、TAB 与达标标准；未解锁项灰显并提示前置练习。
- **设置**：节拍器默认开关、预备拍、音色；导出 / 导入 JSON（不含录音）；清空全部数据（需二次确认）；录音管理（按练习筛选、删除）。

## 课程体系

| 模块 | 练习 |
| --- | --- |
| 热身 | W1 手部热身（固定项）、W2 半音阶爬格、W3 蜘蛛爬格 |
| 技术 · 拨片 | P1.1–P1.4（单弦下拨 / 交替拨 / 两弦交替 / 爬格交替）、P2.1–P2.4（跳弦 / 蜘蛛跨弦 / Am 五声把位 1 / 十六分单弦）、P3.1–P3.4（C 大调开放把位 / 三度模进 / 十六分跨弦 / 三连音交替拨）、P4.1–P4.4（五声两把位连接 / 十六分音阶跑动 / 力度控制 / 护弦入门） |
| 节奏 | R1–R5（打拍与 backbeat / 扫弦型 A / 扫弦型 B / 切分节奏 / 十六分扫弦） |
| 耳训 | E1 单音听辨、E2 大小三和弦、E3 音程听辨 |
| 曲目 | 针对性曲目线 S1–S8：S1 欢乐颂主题（交替拨弦 · 旋律时值）、S2 A 小调五声单音线（换弦）、S3 摇滚强力和弦 Riff（掌根闷音 · 全下拨）、S4 五声摇滚乐句（Am 把位 1）、S5 放克切分 Riff（十六分网格 · 休止与重音）、S6 金属风 Gallop Riff（长-短-短 · 闷音）、S7 慢板旋律（长音 · 揉弦 · 力度）、S8 综合独奏片段（把位连接 · 全音推弦 · 揉弦） |
| 电吉他预备 | G1 闷音基础、G2 力度与音色、G3 推弦 / 揉弦基础 |

## 目录结构

```
src/
  data/        exercises.ts（38 个练习与 TAB 构建）、curriculum.ts（课程顺序与解锁）、labels.ts
  lib/         plan.ts（计划生成）、progression.ts（BPM 阶梯与慢练速度）、repetition.ts（间隔复习）、
               tabLayout.ts（TAB 整页多行排版）、date.ts / format.ts / audio.ts / metronome.ts / recorder.ts / earAudio.ts / storage.ts / toast.ts
  components/  TabView、Metronome、EarGame、Recorder、AudioList、BPMChart、ExerciseCard、SessionItem、Layout 等
  pages/       Onboarding、Today、Method（方法页）、Session、Progress、Library、Settings
  store.ts     zustand 持久化（localStorage key：gitar-practice:v1）
  styles.css   暖木色设计系统；≥1024px 练习页双栏，<1024px 单栏，<720px 移动端适配
public/.nojekyll           GitHub Pages 部署用
.github/workflows/deploy.yml  GitHub Pages 自动构建与发布
开发说明.md    需求与设计规格（v1.0 + v1.1 修订）
```

## 测试

`npm test` 覆盖计划生成与时长分配、BPM 阶梯进阶与慢练速度、间隔复习与连续天数、课程数据完整性（38 个练习的 TAB 小节时值与解锁顺序、针对性曲目标签）、TAB 整页折行排版（不超出容器宽度、A/B 分段）以及日志摘要与录音报错文案，共 6 个测试文件 109 项。

## 部署到 GitHub Pages（多终端访问）

仓库已配置 `.github/workflows/deploy.yml`：推送到 `main` 分支（或在 Actions 页手动运行 `Deploy to GitHub Pages`）后自动执行 `npm ci` → `npm test` → `npm run build`，并把 `dist/` 发布到 GitHub Pages。

- 线上地址：`https://pkuwangj.github.io/gitar-practice/`
- 仓库设置需在 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**。
- 应用使用 `HashRouter` 且 Vite `base: './'`，刷新任意页面不会 404。
- 练习数据只存在各终端浏览器本地，多终端之间不会自动同步；可用「设置 → 导出 JSON / 导入 JSON」迁移进度（录音文件不随 JSON 导出）。
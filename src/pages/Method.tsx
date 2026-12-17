import { Link } from 'react-router-dom';
import { EXERCISES } from '../data/curriculum';

const LOOP = [
  {
    n: '1',
    title: '定下可验证的目标',
    desc: '开始前先看一眼本项的「达标标准」：今天只追一个能检查的结果，例如“在 60 BPM 下整段连续 3 次干净”。',
  },
  {
    n: '2',
    title: '慢速 + 分段',
    desc: '把节拍器降到当前档位的 75% 左右（点「慢练」），只练 A 段或最难的 1 个小节，练到连续 3 次不出错。',
  },
  {
    n: '3',
    title: '拼接，回到档位速度',
    desc: 'A 段 → B 段 → 整段，逐级把段落连起来；节拍器全程开着，动作保持放松。',
  },
  {
    n: '4',
    title: '留下客观反馈',
    desc: '在档位速度下完整弹一遍：勾选三项自评、记一次干净，并录一段回听，只找 1 个最想改的问题。',
  },
  {
    n: '5',
    title: '纠错后再提速',
    desc: '出错就点「本次未通过」，把出错点拆出来单独循环；连续 3 次干净才自动进下一档，绝不带着错误加速。',
  },
];

const PRINCIPLES = [
  {
    title: '慢练先于提速',
    why: '速度里的错误重复越多，坏动作越牢固；只有 100% 弹对的速度才值得重复。',
    how: '节拍器「慢练（约 75%）」一键降速；慢练不计入干净次数，必须回到档位速度再验证。',
  },
  {
    title: '分段循环',
    why: '一次处理的内容越少，注意力越集中；把难点拆小，更容易形成稳定、可重复的动作。',
    how: '六线谱 TAB 上方「整段 / A 段 / B 段」一键切换，先练熟一段，再加下一段。',
  },
  {
    title: '连续 3 次干净',
    why: '“会了”是主观感觉，“连续 3 次做到”是可观察的标准：既防止偶然弹对，也给你明确的过关信号。',
    how: '干净 / 稳定 / 放松三项全勾才能记录一次；连续 3 次自动进下一档 BPM，未通过则连击清零。',
  },
  {
    title: '录音回听',
    why: '演奏时注意力都在手上，耳朵容易“自动修正”；录音让你听到真实的声音，是最便宜的客观反馈。',
    how: '每项都有「录音自检」：练完录一遍，回听时只找 1 个问题，写进今日记录。',
  },
  {
    title: '交错与间隔',
    why: '每天切换不同模块比只练一样更利于长期保持；隔几天再复习，记忆更牢。',
    how: '每日计划固定轮换热身 / 技术 / 曲目 / 节奏·耳训；曲目按 1 / 2 / 4 / 7 / 15 天间隔复习。',
  },
  {
    title: '放松与停止信号',
    why: '紧、痛、麻是错误发力的信号；继续硬练只会把紧张练成习惯，甚至造成劳损。',
    how: '先热身再上琴；手腕、手指出现刺痛就立刻停下甩手放松；每节课结束有放松与记录环节。',
  },
];

const ALLOCATION_ROWS: [string, string, string, string, string][] = [
  ['热身', '3', '5', '5', '唤醒手指与手腕，降低受伤风险，也为后面的练习定好放松的基调'],
  ['技术专项', '7', '10', '15', '头脑最清醒时攻难点：拨片动作、跨弦、速度阶梯'],
  ['应用 / 曲目', '3', '8', '12', '把技术放进音乐里，检验“能不能用出来”，也保持练习动力'],
  ['节奏 / 耳训', '2', '5', '8', '节奏与听辨是底层能力，每天少量但不断线'],
  ['放松与记录', '0', '2', '5', '收尾拉伸，写下今天最想改的 1 个问题，为下次定焦点'],
];

const MYTHS: { wrong: string; right: string }[] = [
  { wrong: '一上手就按原速从头弹到尾', right: '先降到 75% 慢练，把段落练到连续 3 次不出错再提速' },
  { wrong: '带着错音一遍遍重复，指望“多弹几遍就好了”', right: '出错就停下来拆解出错点，单独循环，练对 3 次再连起来' },
  { wrong: '只凭感觉判断“差不多了”', right: '用三项自评 + 连续 3 次干净 + 录音回听来验收' },
  { wrong: '每天只练自己喜欢的一首曲子', right: '交错练习：热身、技术、曲目、节奏/耳训轮换；曲目按间隔复习' },
  { wrong: '手酸了、疼了还硬撑', right: '立刻停下放松，下次降低速度和时长；疼痛不是“练到位”' },
  { wrong: '拨片握得越紧越稳', right: '用刚好不掉的力量握拨片，手腕放松、靠小幅度转动发力' },
];

/**
 * 练习方法页：把 App 背后的教学原则讲清楚，并对应到每个按钮/机制。
 * 内容为通用、被广泛认可的动作技能学习原则（慢练、分段、即时反馈、间隔与交错、放松），不夸大效果。
 */
export default function Method() {
  return (
    <div className="page method">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">科学练法</p>
          <h1 className="page-title">怎么练，比练多久更重要</h1>
        </div>
      </header>

      <p className="page-intro">
        这个 App 不是单纯给你一份“每日任务清单”，而是把几条被广泛认可的动作技能学习原则做成了固定规则：
        <strong>慢速准确、分段循环、即时反馈、交错与间隔、不以疼痛换进步</strong>。下面说明每条原则为什么有效，以及它在 App 里对应哪个按钮。
      </p>

      <section aria-label="每次练习的 5 步闭环">
        <h2 className="method-h2">每次练习的 5 步闭环</h2>
        <ol className="method-loop">
          {LOOP.map((s) => (
            <li key={s.n} className="method-step">
              <span className="method-step-n" aria-hidden="true">
                {s.n}
              </span>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="六条核心练习原则">
        <h2 className="method-h2">六条核心原则 · 为什么有效 · 在 App 里怎么用</h2>
        <div className="method-grid">
          {PRINCIPLES.map((p) => (
            <article key={p.title} className="panel method-card">
              <h3>{p.title}</h3>
              <p className="method-card-label">为什么有效</p>
              <p>{p.why}</p>
              <p className="method-card-label">App 里怎么用</p>
              <p>{p.how}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel" aria-label="一节课的时间怎么分">
        <h2 className="method-h2 method-h2-tight">一节课的时间怎么分（分钟）</h2>
        <div className="method-table-wrap">
          <table className="method-table">
            <thead>
              <tr>
                <th scope="col">模块</th>
                <th scope="col">15 分钟</th>
                <th scope="col">30 分钟</th>
                <th scope="col">45 分钟</th>
                <th scope="col">这样安排的原因</th>
              </tr>
            </thead>
            <tbody>
              {ALLOCATION_ROWS.map(([name, a, b, c, why]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{a}</td>
                  <td>{b}</td>
                  <td>{c}</td>
                  <td className="method-why">{why}</td>
                </tr>
              ))}
              <tr className="method-total">
                <th scope="row">合计</th>
                <td>15</td>
                <td>30</td>
                <td>45</td>
                <td className="method-why">时长越短，越要保证热身和技术专项；哪怕只练 15 分钟也按结构化流程走。</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="muted small">
          换练时间到就停，不硬凑时长；宁可 15 分钟全程专注，也不要 45 分钟边刷手机边弹。
        </p>
      </section>

      <section className="panel" aria-label="常见误区与正确做法">
        <h2 className="method-h2 method-h2-tight">常见误区 → 正确做法</h2>
        <ul className="method-myths">
          {MYTHS.map((m) => (
            <li key={m.wrong}>
              <span className="myth-wrong">✗ {m.wrong}</span>
              <span className="myth-arrow" aria-hidden="true">
                →
              </span>
              <span className="myth-right">✓ {m.right}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel method-start" aria-label="今天就从这三步开始">
        <h2 className="method-h2 method-h2-tight">今天就从这三步开始</h2>
        <ol className="method-start-list">
          <li>去「今日计划」选一个时长开始，第一项永远是热身，先把手指和手腕唤醒。</li>
          <li>每个技术项 / 曲目项：先点节拍器「慢练」，用 TAB 上方的「A 段 / B 段」分段练 3 次，再回到档位速度记干净。</li>
          <li>每个练习录音回听一次，结束时在「今日记录」写下今天最想改的 1 个问题。</li>
        </ol>
        <div className="method-links">
          <Link to="/" className="btn btn-primary">
            去今日计划
          </Link>
          <Link to="/library" className="btn">
            看练习库（{EXERCISES.length} 个练习）
          </Link>
          <Link to="/progress" className="btn">
            看我的进度
          </Link>
        </div>
      </section>
    </div>
  );
}
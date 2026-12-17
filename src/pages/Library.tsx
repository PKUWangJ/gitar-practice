import { useAppStore } from '../store';
import { CATEGORY_ORDER, CATEGORY_TITLES } from '../data/labels';
import { EXERCISES } from '../data/curriculum';
import { exerciseStatus, itemTitle } from '../lib/format';
import ExerciseCard from '../components/ExerciseCard';
import TabView from '../components/TabView';

/**
 * 练习库：按模块分组展示全部练习（未解锁项灰显并标注前置条件）。
 * v1 只读，不提供单独练习入口，保持「计划驱动」。
 */
export default function Library() {
  const exerciseStates = useAppStore((s) => s.exerciseStates);

  return (
    <div className="page library">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">课程体系</p>
          <h1 className="page-title">练习库</h1>
        </div>
      </header>

      <p className="page-intro">
        全部 {EXERCISES.length} 个练习，按模块分组。每日计划会按你的进度自动从这里选取内容：技术、节奏、耳训、曲目按顺序解锁，已掌握的内容会被下一个练习替换。本页只读，供查看目标、动作要点、常见错误、TAB 与达标标准，不提供单独练习入口。
      </p>

      {CATEGORY_ORDER.map((cat) => {
        const list = EXERCISES.filter((ex) => ex.category === cat);
        if (list.length === 0) return null;
        return (
          <section key={cat} className="lib-group" aria-label={CATEGORY_TITLES[cat]}>
            <h2 className="lib-group-title">
              {CATEGORY_TITLES[cat]}
              <span className="muted small"> · {list.length} 个练习</span>
            </h2>
            <div className="lib-list">
              {list.map((ex) => {
                const st = exerciseStatus(ex, exerciseStates);
                const locked = st.tone === 'locked';
                return (
                  <details key={ex.id} className={`lib-item${locked ? ' locked' : ''}`}>
                    <summary className="lib-summary">
                      <span className="tag tag-id">{ex.id}</span>
                      <span className="lib-name">{ex.title}</span>
                      <span className="tag">L{ex.level}</span>
                      <span className={`tag lib-status tone-${st.tone}`}>{st.label}</span>
                    </summary>
                    <div className="lib-body">
                      {locked && ex.unlockAfter && (
                        <p className="lock-note">
                          未解锁：需先掌握{' '}
                          {ex.unlockAfter.map((id) => `${itemTitle(id)}（${id}）`).join('、')}。
                        </p>
                      )}
                      <ExerciseCard exercise={ex} state={exerciseStates[ex.id]} showProgress />
                      {ex.tab && (
                        <div className="panel tab-panel">
                          <div className="panel-head">
                            <div className="panel-title">六线谱 TAB</div>
                          </div>
                          <TabView score={ex.tab} ariaLabel={`${ex.id} ${ex.title} 六线谱`} />
                        </div>
                      )}
                      {ex.earGame && (
                        <p className="muted small">
                          互动听辨在每日计划的耳训日进行：每组 10 题，答对 8 题及以上即掌握。
                        </p>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
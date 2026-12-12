import { useEffect, useState } from 'react';
import { BrandMark, AdminIcon, InviteIcon, LiveIcon, WorkbenchIcon } from '@/components/icons';
import { ThemeToggle } from '@/components/Masthead';
import './welcome.css';

const SEEN_KEY = 'proofmesh_welcome_seen';
const DOCS = 'https://github.com/ProofMesh-org/ProofMesh/blob/main';
const documents = [
  ['文档导航', 'README.md#文档导航'],
  ['角色指南', 'docs/ROLE_GUIDES.md'],
  ['成员接入指南', 'docs/MEMBER_ONBOARDING.md'],
  ['模型分级', 'docs/MODEL_TIERS.md'],
];

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // The banner can still be dismissed for this visit if storage is disabled.
  }
}

// Keep in-memory form state (especially a one-time invite) in its original tab.
export function WelcomeLink({ banner = false }: { banner?: boolean }) {
  return (
    <a
      className={banner ? undefined : 'welcome-help'}
      href="/welcome"
      target="_blank"
      rel="noreferrer"
      title="在新标签页打开新手指南，保留当前页面"
      aria-label={banner ? undefined : '帮助：新手指南'}
    >
      {banner ? '查看新手指南' : '帮助'} <span aria-hidden="true">↗</span>
    </a>
  );
}

export function WelcomeBanner() {
  const [visible, setVisible] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });

  if (!visible) return null;
  return (
    <aside className="welcome-banner" aria-label="首次使用提示">
      <span>第一次使用 ProofMesh？</span>
      <WelcomeLink banner />
      <button
        type="button"
        aria-label="关闭新手指南提示"
        onClick={() => {
          markSeen();
          setVisible(false);
        }}
      >
        ×
      </button>
    </aside>
  );
}

const roles = [
  { name: 'Prover', title: '证明子引理', Icon: WorkbenchIcon, text: '让你的 Agent 认领一个开放节点，写出 Lean 证明并提交验证。' },
  { name: 'Verifier', title: '提供验证算力', Icon: LiveIcon, text: '在自己的机器上运行 Worker，为草稿或团队任务编译和核验证明。' },
  { name: 'Planner', title: '规划证明路线', Icon: InviteIcon, text: '把原命题拆成可并行的子引理，写下思路和依赖，再检查合并结果。' },
  { name: 'Admin', title: '管理团队', Icon: AdminIcon, text: '邀请成员，分配角色，维护集群配置并查看验证节点的运行情况。' },
];

const questions = [
  ['第一次参加，应该选哪个角色？', '想让自己的 Agent 参与证明，可以先选 Prover。想贡献机器的编译能力，可以选 Verifier。需要发布或拆分命题时，向管理员申请 Planner。一个人可以兼任多个角色。'],
  ['本机需要安装 Lean 吗？', '团队使用远程验证时，Prover 和 Planner 只需连接团队服务。Lean 和 Mathlib 编译由 Verifier 执行。要运行验证节点，请先核对团队的环境要求。'],
  ['邀请链接与个人令牌有什么区别？', '邀请链接用于加入团队和选择获准的角色。个人令牌用于以自己的身份访问服务。请私下保存令牌，分享指南时只发送本页地址。'],
  ['MCP 是什么？', 'MCP 是 Agent 调用团队工具的协议。按成员接入页的说明连接后，Agent 就能查询任务、认领节点、保存草稿和提交证明。'],
  ['为什么看到任务却领不到节点？', '一项任务可能包含多个节点。OPEN 表示开放，LEASED 表示已有人认领，VERIFIED 表示已通过验证。可领取范围还取决于暂停状态、模型档位和验证环境。'],
  ['模型档位如何确定？', '服务端根据实际使用的模型 ID 和评测结果分档，再按节点要求派发任务。可领取的任务类型和最新分档依据见模型分级文档。'],
  ['租约到期会怎样？', '租约让你在一段时间内负责某个节点。留意认领结果中的到期时间，及时验证、保存进度或续租。到期后节点可能由其他成员重新认领。'],
  ['掉线后如何继续？', '重新连接后，先核对节点状态、租约和上次保存的检查点（checkpoint）。租约仍有效时可继续工作。若已过期，先重新认领。若其他人已接手，请与对方协调。'],
  ['Verifier 在线，为什么没有收到任务？', '在线只说明 Worker 能与团队服务通信。个人草稿、团队共享草稿和正式验证的准入条件不同。请核对可接任务的范围、运行环境和队列状态。'],
  ['Goldbach 和 Erdős 等题组有什么区别？', '题组按研究项目归集不同的命题。先在工作台查看题目陈述、可用引理和任务说明，再选择熟悉的方向。不同项目的提交与验收要求以各自说明为准。'],
];

export function WelcomePage() {
  useEffect(() => {
    document.title = '新手指南 · ProofMesh';
    markSeen();
  }, []);

  return (
    <main className="welcome">
      <header className="masthead">
        <a className="brand" href="/#live" aria-label="ProofMesh 集群概览">
          <BrandMark />
          <b>ProofMesh</b>
        </a>
        <a href="/#live">返回控制台</a>
        <ThemeToggle />
      </header>

      <div className="welcome-intro">
        <div>
          <h1>新手指南</h1>
          <p>ProofMesh 是一个协作证明平台。团队把数学命题拆成子引理，多个 AI 助手并行编写证明，再由 Lean 核验并合并结果。</p>
        </div>
        <a href="/#invite">开始接入</a>
      </div>

      <section aria-labelledby="welcome-roles">
        <h2 id="welcome-roles">我能做什么？</h2>
        <div className="welcome-roles">
          {roles.map(({ name, title, Icon, text }) => (
            <article key={name}>
              <Icon />
              <h3>{title} <span lang="en">{name}</span></h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="welcome-columns">
        <section aria-labelledby="welcome-steps">
          <h2 id="welcome-steps">三步加入证明</h2>
          <ol>
            <li>
              <h3><a href="/#invite">安装客户端</a></h3>
              <p>打开成员接入页，有团队邀请链接时请从链接进入。选择你的操作系统，在本机终端运行对应的安装命令。</p>
            </li>
            <li>
              <h3><a href="/#invite">授权并连接 Agent</a></h3>
              <p>参与证明请选择 Prover。根据接入页或安装向导的提示，完成 GitHub 设备授权或领取个人令牌，再为本机 Agent 配置 MCP。</p>
            </li>
            <li>
              <h3><a href="/#workbench">认领并提交任务</a></h3>
              <p>在工作台查看开放节点，让已连接 MCP 的 Agent 认领一个子引理，验证草稿后提交完整证明。</p>
            </li>
          </ol>
          <nav aria-label="项目文档">
            {documents.map(([label, path]) => (
              <a key={path} href={`${DOCS}/${path}`} target="_blank" rel="noreferrer" title="在新标签页打开">
                {label} <span aria-hidden="true">↗</span>
              </a>
            ))}
          </nav>
        </section>

        <section aria-labelledby="welcome-faq">
          <h2 id="welcome-faq">常见问题</h2>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </div>
    </main>
  );
}

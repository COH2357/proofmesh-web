import { CopyButton } from './Tile';
import './support-footer.css';

const FEEDBACK_FORM = 'https://github.com/ProofMesh-org/ProofMesh/issues/new?template=bug_report.yml';
const QQ_GROUP = '839963861';

export function SupportFooter() {
  return (
    <footer className="site-support">
      <div>
        <a href={FEEDBACK_FORM} target="_blank" rel="noreferrer" aria-describedby="site-feedback-note">
          反馈网站问题
        </a>
        <p className="note" id="site-feedback-note">
          GitHub 反馈公开可见，请核对内容并移除令牌、邀请码或私有材料。
        </p>
      </div>
      <div className="site-support__group">
        <span>QQ 交流群 {QQ_GROUP}</span>
        <CopyButton value={QQ_GROUP} label="群号已复制">复制群号</CopyButton>
      </div>
    </footer>
  );
}

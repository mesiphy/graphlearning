import { useNodeStore } from '../stores/nodeStore';
import { LearningNode } from '../types';
import AppIcon from './AppIcon';

interface AncestorBreadcrumbProps {
  nodeId: string;
}

/**
 * Breadcrumb navigation showing ancestor path
 */
export default function AncestorBreadcrumb({ nodeId }: AncestorBreadcrumbProps) {
  const { getAncestorPath, selectNode } = useNodeStore();
  const path = getAncestorPath(nodeId);

  if (path.length === 0) {
    return null;
  }

  const handleNodeClick = (node: LearningNode) => {
    selectNode(node.id);
  };

  return (
    <div className="ancestor-breadcrumb">
      {path.map((node, index) => (
        <span key={node.id} className="breadcrumb-item">
          <button
            className="breadcrumb-button"
            onClick={() => handleNodeClick(node)}
            title={node.question}
          >
            <AppIcon name={node.questionType === 'root' ? 'network' : 'branch'} size={14} />
            {node.question.slice(0, 20)}
            {node.question.length > 20 ? '...' : ''}
          </button>
          {index < path.length - 1 && (
            <span className="breadcrumb-separator">
              <AppIcon name="chevron-right" size={13} />
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

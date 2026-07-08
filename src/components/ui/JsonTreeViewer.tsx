import JsonView from '@uiw/react-json-view';
import { githubLightTheme } from '@uiw/react-json-view/githubLight';
import { useMemo } from 'react';

interface JsonTreeViewerProps {
  data: any;
  className?: string;
}

export default function JsonTreeViewer({ data, className = "" }: JsonTreeViewerProps) {
  const parsedData = useMemo(() => {
    if (typeof data === 'string') {
      try {
        return JSON.parse(data);
      } catch (e) {
        return data; // Not valid JSON string, fallback to raw string
      }
    }
    return data;
  }, [data]);

  return (
    <div className={`p-4 bg-[#f6f8fa] rounded-xl ring-1 ring-black/[0.04] overflow-x-auto ${className}`}>
      <div className="font-mono text-[13px]">
        <JsonView 
          value={parsedData} 
          style={{
            ...githubLightTheme,
            backgroundColor: 'transparent'
          }}
          displayDataTypes={false}
          displayObjectSize={false}
          collapsed={1} // Collapse deeper than level 1 by default
        />
      </div>
    </div>
  );
}

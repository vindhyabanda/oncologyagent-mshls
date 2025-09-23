'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Custom link component to ensure links open in new tab and are styled properly
          a: ({ ...props }) => (
            <a
              {...props}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-800 underline break-all"
            />
          ),
          // Custom paragraph component to remove default margins
          p: ({ ...props }) => (
            <p {...props} className="mb-2 last:mb-0" />
          ),
          // Custom code component for inline code
          code: ({ ...props }) => (
            <code
              {...props}
              className="px-1 py-0.5 rounded text-sm font-mono bg-gray-100 text-gray-800"
            />
          ),
          // Custom list components
          ul: ({ ...props }) => (
            <ul {...props} className="list-disc list-inside mb-2" />
          ),
          ol: ({ ...props }) => (
            <ol {...props} className="list-decimal list-inside mb-2" />
          ),
          li: ({ ...props }) => (
            <li {...props} className="mb-1" />
          ),
          // Custom strong/bold component
          strong: ({ ...props }) => (
            <strong {...props} className="font-semibold" />
          ),
          // Custom emphasis/italic component
          em: ({ ...props }) => (
            <em {...props} className="italic" />
          ),
          // Custom heading components
          h1: ({ ...props }) => (
            <h1 {...props} className="text-lg font-bold mb-2" />
          ),
          h2: ({ ...props }) => (
            <h2 {...props} className="text-base font-bold mb-2" />
          ),
          h3: ({ ...props }) => (
            <h3 {...props} className="text-sm font-bold mb-1" />
          ),
          // Custom blockquote component
          blockquote: ({ ...props }) => (
            <blockquote
              {...props}
              className="border-l-4 border-gray-300 pl-4 italic my-2"
            />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
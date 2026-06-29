import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { cn } from '@/lib/utils';
import { normalizeMarkdownForDisplay } from '@/lib/normalizeMarkdownForDisplay';

/** Allow GFM tables + limited safe HTML (sanitized). */
const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    th: [...(defaultSchema.attributes?.th || []), 'colSpan', 'rowSpan', 'align'],
    td: [...(defaultSchema.attributes?.td || []), 'colSpan', 'rowSpan', 'align'],
    div: [...(defaultSchema.attributes?.div || []), 'className'],
    span: [...(defaultSchema.attributes?.span || []), 'className'],
  },
};

const rehypePlugins = [rehypeRaw, [rehypeSanitize, sanitizeSchema]];

/**
 * Renders Markdown with GFM (tables, strikethrough, task lists) and sanitized HTML.
 */
export default function RichMarkdown({ children, className }) {
  if (children == null || children === '') return null;

  const content = normalizeMarkdownForDisplay(children);

  return (
    <div
      className={cn(
        'prose prose-sm prose-slate max-w-none break-words',
        'overflow-x-auto',
        '[&_h3]:text-sm [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5',
        '[&_p]:my-1.5 [&_ul]:my-1.5 [&_ol]:my-1.5',
        '[&_table]:text-xs [&_table]:my-2',
        '[&_th]:px-2 [&_th]:py-1 [&_td]:px-2 [&_td]:py-1',
        '[&_thead]:bg-muted/50',
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

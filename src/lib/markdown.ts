import MarkdownIt from 'markdown-it';
import GithubSlugger from 'github-slugger';
import { renderMermaidSVG } from 'beautiful-mermaid';
import { createHighlighter } from 'shiki';

const highlight = await createHighlighter({
  themes: ['github-light', 'github-dark-default'],
  langs: ['bash', 'rust', 'json', 'sql', 'toml', 'graphql', 'yaml', 'ini'],
});
const languages: Record<string,string> = {
  sh: 'Shell', bash: 'Shell', rust: 'Rust', json: 'JSON', sql: 'SQL', toml: 'TOML',
  graphql: 'GraphQL', yaml: 'YAML', ini: 'INI', prompt: 'Agent prompt', text: 'Text',
};
const copyIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h1"/></svg>';
const escape = new MarkdownIt().utils.escapeHtml;
export function snippet(code: string, lang: string, label?: string) {
  const name = label || languages[lang] || 'Code';
  const html = highlight.codeToHtml(code.trimEnd(), {
    lang: highlight.getLoadedLanguages().includes(lang) ? lang : 'text',
    themes: { light: 'github-light', dark: 'github-dark-default' },
  });
  return `<div class="snippet${lang === 'prompt' ? ' prompt' : ''}"><div class="snippet-bar"><span>${escape(name)}</span><button type="button" data-copy-code aria-label="Copy ${escape(name)}">${copyIcon} Copy</button></div>${html}</div>`;
}

export type Heading = { id: string; text: string; level: string };
export function renderArticle(body: string, configuration = false) {
  const md = new MarkdownIt();
  const toc: Heading[] = [];
  const slugger = new GithubSlugger();
  const tokens = md.parse(body, {});
  tokens.forEach((token, i) => {
    if (configuration && token.type === 'tr_open' && tokens[i+1].type === 'td_open') {
      const name = tokens[i+2].children?.find(t => t.type === 'code_inline')?.content;
      if (name) token.attrSet('id', 'env-' + name.replace(/[<>]/g, '').toLowerCase());
    }
    if (token.type !== 'heading_open') return;
    const text = tokens[i+1].children?.map(t => t.content).join('') || tokens[i+1].content;
    const id = slugger.slug(text);
    token.attrSet('id', id);
    toc.push({ id, text, level: token.tag });
    const method = text.match(/^(GET|POST|PUT|DELETE|PATCH) (\/.*)$/);
    if (method) {
      token.attrSet('class', 'operation');
      const inline = tokens[i+1].children![0];
      inline.type = 'html_inline';
      inline.content = `<span class="verb ${method[1].toLowerCase()}">${method[1]}</span> ${escape(method[2])}`;
    }
  });
  md.renderer.rules.heading_close = (tokens, idx) => {
    const id = tokens[idx-2].attrGet('id');
    return `<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></${tokens[idx].tag}>\n`;
  };
  const image = md.renderer.rules.image!;
  md.renderer.rules.image = (tokens, i, options, env, renderer) => {
    const token = tokens[i];
    const src = token.attrGet('src') || '';
    if (!/^\/assets\/[a-z0-9-]+-light\.png$/.test(src)) return image(tokens, i, options, env, renderer);
    token.attrSet('class', 'light-only');
    const light = image(tokens, i, options, env, renderer);
    token.attrSet('src', src.replace('-light.png', '-dark.png'));
    token.attrSet('class', 'dark-only');
    return light + image(tokens, i, options, env, renderer);
  };
  md.renderer.rules.table_open = () => '<div class="table-wrap" tabindex="0" role="region" aria-label="Reference table"><table>';
  md.renderer.rules.table_close = () => '</table></div>\n';
  md.renderer.rules.fence = (tokens, idx) => {
    const { info, content } = tokens[idx];
    const lang = info.trim().split(/\s+/)[0];
    if (lang !== 'mermaid') return snippet(content, lang);
    // Use local fonts and keep marker IDs unique across diagrams in the same article.
    const svg = renderMermaidSVG(content, { font: 'Geist Variable', fg: 'var(--ink)', bg: 'var(--paper)',
      accent: 'var(--hot)', line: 'var(--muted)', transparent: true })
      .replace(/@import[^\n]+/g, '')
      .replace(/ id="/g, ` id="diagram-${idx}-`)
      .replace(/url\(#/g, `url(#diagram-${idx}-`);
    return `<figure class="diagram"><button class="zoom" aria-label="Expand diagram" aria-haspopup="dialog">${svg}<span>Expand ↗</span></button><details><summary>Diagram source</summary><pre>${escape(content)}</pre></details></figure>`;
  };
  return { html: md.renderer.render(tokens, md.options, {}), toc };
}

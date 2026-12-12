var MarkdownHighlightInFWWebExPage = {};
MarkdownHighlightInFWWebExPage.unescapeHTML = function (html) {
    var htmlNode = document.createElement('DIV');
    htmlNode.innerHTML = html;
    if (htmlNode.innerText !== undefined)
        return htmlNode.innerText; // IE
    return htmlNode.textContent; // FF
};
MarkdownHighlightInFWWebExPage.convertMD = function (idOrElement) {
    try {
        if (typeof jQuery === 'undefined') {
            console.error('jQuery is not loaded. Markdown conversion aborted.');
            return;
        }
        if (typeof hljs === 'undefined') {
            console.warn('Highlight.js is not loaded. Code highlighting will be skipped.');
        }
        if (typeof window.markdownit === 'undefined') {
            console.error('markdown-it is not loaded. Markdown conversion aborted.');
            return;
        }
        // List of plugins
        const plugins = [
            'markdownitMark',
            'markdownitSub',
            'markdownitSup',
            'markdownitEmoji',
            'markdownitTaskLists',
            'markdownitContainer',
            'markdownitFootnote',
            'markdownitMultimdTable',
            'markdownitFrontMatter',
            'markdownitBlockquoteCite'
        ];
        // Filter available plugins
        const availablePlugins = plugins.filter(plugin => window[plugin]);
        const missingPlugins = plugins.filter(plugin => !window[plugin]);
        if (missingPlugins.length > 0) {
            console.warn(`Some markdown-it plugins are not loaded: ${missingPlugins.join(', ')}. Proceeding with available plugins.`);
        }
        // Normalize idOrElement to string (ID) or DOM element
        var id = typeof idOrElement === 'string' ? idOrElement : idOrElement.id;
        console.info('Converting markdown for ID: ' + id + ' using markdown-it');
        var md = window.markdownit({
            html: true,
            highlight: function (str, lang) {
                if (typeof hljs !== 'undefined' && lang && hljs.getLanguage(lang)) {
                    try {
                        return hljs.highlight(str, { language: lang }).value;
                    } catch (__) {}
                }
                return '';
            }
        });
        // Add only available plugins
        availablePlugins.forEach(plugin => {
            md.use(window[plugin]);
        });
        // Process the element
        var block = typeof idOrElement === 'string' ? jQuery('#' + id) : jQuery(idOrElement);
        if (block.length === 0) {
            console.error('Element with ID ' + id + ' not found.');
            return;
        }
        if (!block.hasClass('markdown')) {
            console.warn('Element with ID ' + id + ' does not have class "markdown".');
        }
        var rawtext = MarkdownHighlightInFWWebExPage.unescapeHTML(block[0].innerHTML);
        // Extract frontmatter
        var env = {};
        md.render(rawtext, env);
        var frontmatter = env.frontMatter || {}; // Try to get from the plugin
        var content = env.content || rawtext; // Fallback to original text
        // If frontmatter was not extracted by the plugin, parse manually with regex (alternative)
        if (!frontmatter.title && !frontmatter.author && !frontmatter.date) {
            var fmMatch = rawtext.match(/^---\s*([\s\S]*?)\s*---/);
            if (fmMatch) {
                var fmText = fmMatch[1].trim(); // Extract content between ---
                var lines = fmText.split('\n');
                lines.forEach(line => {
                    var parts = line.split(':');
                    if (parts.length >= 2) {
                        var key = parts[0].trim();
                        var value = parts.slice(1).join(':').trim();
                        frontmatter[key] = value;
                    }
                });
                content = rawtext.replace(fmMatch[0], '').trim(); // Remove frontmatter from content
            }
        }
        // Render the frontmatter as a custom header (only once)
        var header = jQuery('<div class="report-header"></div>');
        header.append(`<h1>${frontmatter.title || 'No Title'}</h1>`);
        header.append(`<div class="meta-info"><p>Author: ${frontmatter.author || 'No Author'}</p><p>Date: ${frontmatter.date || 'No Date'}</p></div>`);
        // Render the remaining content
        var md_html = md.render(content);
        // Use a temporary wrapper to manipulate the rendered HTML
        var tempWrapper = jQuery('<div></div>');
        tempWrapper.html(md_html);
        // Remove any residual <h2> with frontmatter raw text (fallback)
        tempWrapper.find('h2:contains("title:")').remove();
        // Wrap tables in a responsive div and clean up alignment styles
        tempWrapper.find('table').each(function () {
            var $table = jQuery(this);
            $table.removeAttr('style'); // Remove inline styles
            //TODO [ROADMAP.md#NX-003]: Remove inline styles from cells?
            $table.find('th, td').removeAttr('style'); // Remove inline styles from cells
            $table.wrap('<div class="table-responsive mt-4"></div>');
            $table.addClass('table table-bordered table-sm table-striped');
        });
        // Get the modified HTML
        md_html = tempWrapper.html();
        // Insert header and modified content as HTML string before the block
        block.before(header[0].outerHTML + md_html);
        block[0].hidden = true;
        // Inject CSS for styling
        var style = jQuery('<style>')
            .text(`
                .report-header {
                    padding: 15px;
                    margin-bottom: 20px;
                    border-radius: 5px;
                    border-left: 4px solid #007bff;
                    font-family: Arial, sans-serif;
                }
                .report-header h1 { margin: 0 0 10px 0; font-size: 1.5em; font-weight: bold; }
                .report-header .meta-info { display: flex; justify-content: space-between; font-size: 0.9em; opacity: 0.9; }
                .report-header .meta-info p { margin: 0; padding: 0; }
            `);
        jQuery('head').append(style);
        // Code highlighting, if available (after insertion to ensure elements are in DOM)
        if (typeof hljs !== 'undefined') {
            jQuery('pre code').each(function (i, block) {
                hljs.highlightElement(block);
            });
        }
    } catch (exc) {
        console.error('Markdown conversion error for ID ' + id + ':', exc);
    }
};

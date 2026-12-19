<?php
if (!defined('ABSPATH')) {
    exit;
}

function tools_enqueue_scripts()
{
    $queried_post = get_queried_object();
    $post_slug = ($queried_post instanceof WP_Post) ? (string) $queried_post->post_name : '';
    $post_content = ($queried_post instanceof WP_Post) ? (string) $queried_post->post_content : '';

    // Tool-specific CSS (Background Remover checkerboard, Create PDF grid/modal, Document Scanner, Protect PDF, Meta Tag, Robots.txt, Dev Tools)
    $extra_css_path = get_theme_file_path('/assets/css/tools-extra.css');
    if (file_exists($extra_css_path)) {
        wp_enqueue_style(
            'tools-extra-style',
            get_theme_file_uri('/assets/css/tools-extra.css'),
            ['toolnest-main'],
            filemtime($extra_css_path)
        );
    }

    if (is_singular('tool') && 'cv-maker' === $post_slug || has_shortcode($post_content, 'tool_cv_maker')) {
        $style_path = get_theme_file_path('/assets/css/cv-style.css');
        if (file_exists($style_path)) {
            wp_enqueue_style(
                'tools-cv-style',
                get_theme_file_uri('/assets/css/cv-style.css'),
                ['toolnest-main'],
                filemtime($style_path)
            );
        }
    }

    // Register external CDN libraries required by PDF, Word, Excel, ZIP, and QR tools
    wp_register_script(
        'toolnest-jszip',
        'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
        [],
        '3.10.1',
        true
    );
    wp_register_script(
        'toolnest-pdfjs',
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
        [],
        '3.11.174',
        true
    );
    wp_add_inline_script(
        'toolnest-pdfjs',
        'if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; }',
        'after'
    );
    wp_register_script(
        'toolnest-pdflib',
        'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',
        [],
        '1.17.1',
        true
    );
    wp_register_script(
        'toolnest-qrcode',
        'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js',
        [],
        '1.4.4',
        true
    );
    wp_register_script(
        'toolnest-docx-preview',
        'https://cdn.jsdelivr.net/npm/docx-preview@0.1.20/dist/docx-preview.min.js',
        ['toolnest-jszip'],
        '0.1.20',
        true
    );
    wp_register_script(
        'toolnest-html2canvas',
        'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
        [],
        '1.4.1',
        true
    );

    // Map every tool script to its matching shortcodes, slugs, and CDN dependencies
    $tools_map = [
        'age-calculator' => [
            'shortcodes' => ['tool_age_calculator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'amount-to-words' => [
            'shortcodes' => ['tool_amount_to_words'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'background-remover' => [
            'shortcodes' => ['tool_background_remover'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'bangla-typing-test' => [
            'shortcodes' => ['tool_bangla_typing_test'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'bijoy-to-unicode' => [
            'shortcodes' => ['tool_bijoy_to_unicode'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'bold-text-generator' => [
            'shortcodes' => ['tool_bold_text_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'bulk-image-resizer' => [
            'shortcodes' => ['tool_bulk_image_resizer'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-jszip'],
        ],
        'color-picker' => [
            'shortcodes' => ['tool_color_picker'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'create-pdf' => [
            'shortcodes' => ['tool_create_pdf'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdfjs', 'toolnest-pdflib'],
        ],
        'currency-converter' => [
            'shortcodes' => ['tool_currency_converter'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'cv-maker' => [
            'shortcodes' => ['tool_cv_maker'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'developer-webmaster-tools' => [
            'shortcodes' => ['tool_developer_webmaster_tools'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'discount-vat-profit-calculator' => [
            'shortcodes' => ['tool_discount_vat_profit_calculator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'document-scanner' => [
            'shortcodes' => ['tool_document_scanner'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdflib'],
        ],
        'excel-to-pdf' => [
            'shortcodes' => ['tool_excel_to_pdf'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-jszip', 'toolnest-pdflib'],
        ],
        'image-alt-text-generator' => [
            'shortcodes' => ['tool_image_alt_text_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'image-compressor' => [
            'shortcodes' => ['tool_image_compressor'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'image-format-converter' => [
            'shortcodes' => ['tool_image_format_converter'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-jszip'],
        ],
        'image-resizer' => [
            'shortcodes' => ['tool_image_resizer'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'image-to-pdf' => [
            'shortcodes' => ['tool_image_to_pdf'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdflib'],
        ],
        'image-upscaler' => [
            'shortcodes' => ['tool_image_upscaler'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'invoice-generator' => [
            'shortcodes' => ['tool_invoice_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'json-formatter' => [
            'shortcodes' => ['tool_json_formatter'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'land-area-converter' => [
            'shortcodes' => ['tool_land_area_converter'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'loan-emi-fdr-dps-calculator' => [
            'shortcodes' => ['tool_loan_emi_fdr_dps_calculator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'lorem-ipsum-generator' => [
            'shortcodes' => ['tool_lorem_ipsum_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'meta-tag-generator' => [
            'shortcodes' => ['tool_meta_tag_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'passport-photo-maker' => [
            'shortcodes' => ['tool_passport_photo_maker'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'password-generator' => [
            'shortcodes' => ['tool_password_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'pdf-merge-split' => [
            'shortcodes' => ['tool_pdf_merge_split'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdflib'],
        ],
        'pdf-to-excel' => [
            'shortcodes' => ['tool_pdf_to_excel'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdfjs', 'toolnest-jszip'],
        ],
        'pdf-to-jpg' => [
            'shortcodes' => ['tool_pdf_to_jpg'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdfjs', 'toolnest-jszip'],
        ],
        'pdf-to-word' => [
            'shortcodes' => ['tool_pdf_to_word'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdfjs', 'toolnest-jszip'],
        ],
        'protect-pdf' => [
            'shortcodes' => ['tool_protect_pdf'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-pdfjs', 'toolnest-pdflib'],
        ],
        'qr-code-generator' => [
            'shortcodes' => ['tool_qr_code_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-qrcode'],
        ],
        'robots-txt-generator' => [
            'shortcodes' => ['tool_robots_txt_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'signature-maker' => [
            'shortcodes' => ['tool_signature_maker'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'text-tools' => [
            'shortcodes' => ['tool_text_tools'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'utm-link-builder' => [
            'shortcodes' => ['tool_utm_link_builder'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'whatsapp-link-generator' => [
            'shortcodes' => ['tool_whatsapp_link_generator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'word-to-pdf' => [
            'shortcodes' => ['tool_word_to_pdf'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main', 'toolnest-jszip', 'toolnest-docx-preview', 'toolnest-html2canvas', 'toolnest-pdflib'],
        ],
        'video-to-audio' => [
            'shortcodes' => ['tool_video_to_audio', 'tool_youtube_downloader'],
            'slugs' => ['youtube-downloader', 'video-to-audio'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'youtube-playlist-downloader' => [
            'shortcodes' => ['tool_youtube_playlist_downloader', 'tool_playlist_downloader'],
            'slugs' => ['youtube-playlist-downloader'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
        'nu-cgpa-calculator' => [
            'shortcodes' => ['tool_nu_cgpa_calculator', 'tool_cgpa_calculator'],
            'slugs' => ['nu-cgpa-calculator', 'cgpa-calculator'],
            'deps' => ['toolnest-bootstrap', 'toolnest-main'],
        ],
    ];

    foreach ($tools_map as $script_key => $cfg) {
        $should_load = false;

        $slugs = isset($cfg['slugs']) ? $cfg['slugs'] : [$script_key];
        if ('' !== $post_slug && in_array($post_slug, $slugs, true)) {
            $should_load = true;
        }

        if (!$should_load && '' !== $post_content && !empty($cfg['shortcodes'])) {
            foreach ($cfg['shortcodes'] as $sc_tag) {
                if (has_shortcode($post_content, $sc_tag)) {
                    $should_load = true;
                    break;
                }
            }
        }

        if (!$should_load) {
            continue;
        }

        $rel_path = '/assets/js/tools/' . $script_key . '.js';
        $script_path = get_theme_file_path($rel_path);
        if (!file_exists($script_path)) {
            continue;
        }

        wp_enqueue_script(
            'tools-' . $script_key,
            get_theme_file_uri($rel_path),
            $cfg['deps'],
            filemtime($script_path),
            true
        );

        // Inject authoritative NU syllabus JSON directly on the NU CGPA Calculator page
        if ('nu-cgpa-calculator' === $script_key) {
            $nu_json_path = get_theme_file_path('/data/nu-honours-cgpa-data.json');
            if (file_exists($nu_json_path)) {
                $nu_decoded = json_decode((string) file_get_contents($nu_json_path), true);
                if (is_array($nu_decoded)) {
                    wp_add_inline_script(
                        'tools-' . $script_key,
                        'window.toolnestNuCgpaData = ' . wp_json_encode($nu_decoded, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . ';',
                        'before'
                    );
                }
            }
        }
    }
}
add_action('wp_enqueue_scripts', 'tools_enqueue_scripts');

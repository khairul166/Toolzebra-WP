<?php
/**
 * ToolZebra — Built-in Zero-Plugin One-Click Demo Importer & Exporter
 *
 * Adds Appearance -> Import Demo Data to recreate the exact localhost site
 * (Pages, Templates, 42 Tools, Categories, Primary Mega Menu, Widgets, and Settings)
 * in a single click on any fresh WordPress installation.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Return absolute path to the bundled demo-data.json file.
 */
function toolnest_demo_data_file_path()
{
    return get_theme_file_path('/inc/demo-data.json');
}

/**
 * Load and decode inc/demo-data.json.
 *
 * @return array|WP_Error
 */
function toolnest_load_demo_data()
{
    $file = toolnest_demo_data_file_path();
    if (!file_exists($file)) {
        return new WP_Error('missing_demo_file', __('Demo data file (inc/demo-data.json) was not found.', 'toolnest'));
    }

    $raw = file_get_contents($file);
    $data = json_decode((string) $raw, true);
    if (!is_array($data)) {
        return new WP_Error('invalid_demo_json', __('Demo data JSON is corrupted or unreadable.', 'toolnest'));
    }

    return $data;
}

/**
 * Build a portable, ID-independent snapshot of the current WordPress site.
 *
 * @return array
 */
function toolnest_build_current_site_demo_snapshot()
{
    $snapshot = [
        'version' => '1.0',
        'exported_at' => gmdate('c'),
        'options' => [
            'blogname' => get_option('blogname', 'ToolZebra'),
            'blogdescription' => get_option('blogdescription', 'Free Online Tools That Just Work'),
            'show_on_front' => get_option('show_on_front', 'page'),
            'front_page_slug' => get_post_field('post_name', (int) get_option('page_on_front')) ?: 'home',
            'posts_page_slug' => get_option('page_for_posts') ? (string) get_post_field('post_name', (int) get_option('page_for_posts')) : '',
            'permalink_structure' => get_option('permalink_structure', '/%postname%/'),
            'posts_per_page' => (int) get_option('posts_per_page', 10),
        ],
        'taxonomies' => [
            'tool_category' => [],
            'tool_tag' => [],
        ],
        'pages' => [],
        'tools' => [],
        'posts' => [],
        'menus' => [],
        'sidebars' => [],
    ];

    // 1. Tool Taxonomies
    foreach (['tool_category', 'tool_tag'] as $tax) {
        $terms = get_terms([
            'taxonomy' => $tax,
            'hide_empty' => false,
            'orderby' => 'term_id',
            'order' => 'ASC',
        ]);
        if (!is_wp_error($terms)) {
            foreach ($terms as $term) {
                $parent_slug = '';
                if ($term->parent) {
                    $pt = get_term($term->parent, $tax);
                    if ($pt && !is_wp_error($pt)) {
                        $parent_slug = $pt->slug;
                    }
                }
                $snapshot['taxonomies'][$tax][] = [
                    'slug' => $term->slug,
                    'name' => $term->name,
                    'description' => $term->description,
                    'parent_slug' => $parent_slug,
                ];
            }
        }
    }

    // 2. Pages (skip default sample-page)
    $pages = get_pages([
        'post_status' => ['publish'],
        'sort_column' => 'menu_order,post_title',
        'sort_order' => 'ASC',
    ]);
    foreach ($pages as $p) {
        if ('sample-page' === $p->post_name) {
            continue;
        }
        $parent_slug = $p->post_parent ? (string) get_post_field('post_name', $p->post_parent) : '';
        $snapshot['pages'][] = [
            'slug' => $p->post_name,
            'title' => $p->post_title,
            'content' => $p->post_content,
            'excerpt' => $p->post_excerpt,
            'status' => $p->post_status,
            'menu_order' => (int) $p->menu_order,
            'parent_slug' => $parent_slug,
            'template' => (string) get_post_meta($p->ID, '_wp_page_template', true),
        ];
    }

    // 3. Tools (CPT: tool)
    $tools = get_posts([
        'post_type' => 'tool',
        'post_status' => ['publish'],
        'posts_per_page' => -1,
        'orderby' => 'title',
        'order' => 'ASC',
    ]);
    $tool_meta_keys = [
        '_toolnest_tool_icon',
        '_toolnest_tool_keywords',
        '_toolnest_tool_path',
        '_toolnest_source_id',
        '_toolnest_view_count',
    ];
    foreach ($tools as $t) {
        $cats = wp_get_post_terms($t->ID, 'tool_category', ['fields' => 'slugs']);
        $tags = wp_get_post_terms($t->ID, 'tool_tag', ['fields' => 'slugs']);
        $meta = [];
        foreach ($tool_meta_keys as $mk) {
            $val = get_post_meta($t->ID, $mk, true);
            if ('' !== $val && null !== $val) {
                $meta[$mk] = $val;
            }
        }
        $snapshot['tools'][] = [
            'slug' => $t->post_name,
            'title' => $t->post_title,
            'content' => $t->post_content,
            'excerpt' => $t->post_excerpt,
            'status' => $t->post_status,
            'menu_order' => (int) $t->menu_order,
            'categories' => is_wp_error($cats) ? [] : array_values($cats),
            'tags' => is_wp_error($tags) ? [] : array_values($tags),
            'meta' => $meta,
        ];
    }

    // 4. Blog Posts (skip default hello-world)
    $blog_posts = get_posts([
        'post_type' => 'post',
        'post_status' => ['publish'],
        'posts_per_page' => -1,
        'orderby' => 'date',
        'order' => 'DESC',
    ]);
    foreach ($blog_posts as $bp) {
        if ('hello-world' === $bp->post_name) {
            continue;
        }
        $bcats = wp_get_post_terms($bp->ID, 'category', ['fields' => 'names']);
        $snapshot['posts'][] = [
            'slug' => $bp->post_name,
            'title' => $bp->post_title,
            'content' => $bp->post_content,
            'excerpt' => $bp->post_excerpt,
            'status' => $bp->post_status,
            'categories' => is_wp_error($bcats) ? [] : array_values($bcats),
        ];
    }

    // 5. Navigation Menus
    $locations = get_nav_menu_locations();
    $menu_to_locations = [];
    foreach ($locations as $loc => $mid) {
        if ($mid) {
            $menu_to_locations[(int) $mid][] = $loc;
        }
    }

    foreach (wp_get_nav_menus() as $menu) {
        $items = wp_get_nav_menu_items($menu->term_id);
        $export_items = [];
        if (is_array($items)) {
            foreach ($items as $it) {
                $obj_slug = '';
                if ('post_type' === $it->type) {
                    $obj_slug = (string) get_post_field('post_name', (int) $it->object_id);
                } elseif ('taxonomy' === $it->type) {
                    $term = get_term((int) $it->object_id, $it->object);
                    if ($term && !is_wp_error($term)) {
                        $obj_slug = $term->slug;
                    }
                }
                $mega = get_post_meta($it->ID, '_toolnest_mega_menu', true);
                $export_items[] = [
                    'source_id' => (int) $it->ID,
                    'parent_source_id' => (int) $it->menu_item_parent,
                    'order' => (int) $it->menu_order,
                    'title' => $it->title,
                    'type' => $it->type,
                    'object' => $it->object,
                    'object_slug' => $obj_slug,
                    'url' => ('custom' === $it->type) ? $it->url : '',
                    'target' => $it->target,
                    'classes' => array_values(array_filter((array) $it->classes)),
                    'mega_menu' => ('1' === $mega),
                ];
            }
        }
        $snapshot['menus'][] = [
            'name' => str_replace('ToolNest', 'ToolZebra', $menu->name),
            'locations' => $menu_to_locations[(int) $menu->term_id] ?? [],
            'items' => $export_items,
        ];
    }

    // 6. Sidebars & Widgets
    $theme_sidebars = [
        'header-leaderboard-ad',
        'tool-page-sidebar',
        'tool-incontent-ad',
        'above-footer-ad',
        'footer-widget',
    ];
    $sidebars_widgets = get_option('sidebars_widgets', []);
    foreach ($theme_sidebars as $sb_id) {
        $snapshot['sidebars'][$sb_id] = [];
        $widget_ids = isset($sidebars_widgets[$sb_id]) && is_array($sidebars_widgets[$sb_id])
            ? $sidebars_widgets[$sb_id]
            : [];

        foreach ($widget_ids as $wid) {
            if (!preg_match('/^(.+)-(\d+)$/', $wid, $m)) {
                continue;
            }
            $base = $m[1];
            $num = (int) $m[2];
            $all_instances = get_option('widget_' . $base, []);
            $inst = isset($all_instances[$num]) && is_array($all_instances[$num]) ? $all_instances[$num] : [];

            if (!empty($inst['selected_tools']) && is_array($inst['selected_tools'])) {
                $slugs = [];
                foreach ($inst['selected_tools'] as $tid) {
                    $s = get_post_field('post_name', (int) $tid);
                    if ($s) {
                        $slugs[] = $s;
                    }
                }
                $inst['selected_tool_slugs'] = $slugs;
                unset($inst['selected_tools']);
            }
            if (!empty($inst['selected_pages']) && is_array($inst['selected_pages'])) {
                $slugs = [];
                foreach ($inst['selected_pages'] as $pid) {
                    $s = get_post_field('post_name', (int) $pid);
                    if ($s) {
                        $slugs[] = $s;
                    }
                }
                $inst['selected_page_slugs'] = $slugs;
                unset($inst['selected_pages']);
            }

            $snapshot['sidebars'][$sb_id][] = [
                'id_base' => $base,
                'settings' => $inst,
            ];
        }
    }

    return $snapshot;
}

/**
 * Run the One-Click Demo Import safely without creating duplicate posts/pages/terms.
 *
 * @param array $flags Import flags (pages, tools, posts, menus, widgets, settings, overwrite).
 * @return array|WP_Error Summary stats.
 */
function toolnest_run_demo_import($flags = [])
{
    $data = toolnest_load_demo_data();
    if (is_wp_error($data)) {
        return $data;
    }

    $defaults = [
        'pages' => true,
        'tools' => true,
        'posts' => true,
        'menus' => true,
        'widgets' => true,
        'settings' => true,
        'overwrite' => false,
    ];
    $opts = wp_parse_args($flags, $defaults);

    $stats = [
        'terms_created' => 0,
        'pages_created' => 0,
        'pages_updated' => 0,
        'tools_created' => 0,
        'tools_updated' => 0,
        'posts_created' => 0,
        'menus_imported' => 0,
        'widgets_imported' => 0,
        'settings_updated' => false,
    ];

    // 1. Import Tool Taxonomies (needed before tools & menus)
    if (!empty($opts['tools']) && !empty($data['taxonomies']) && is_array($data['taxonomies'])) {
        foreach (['tool_category', 'tool_tag'] as $tax) {
            if (!taxonomy_exists($tax) || empty($data['taxonomies'][$tax])) {
                continue;
            }
            foreach ($data['taxonomies'][$tax] as $t_item) {
                $slug = sanitize_title($t_item['slug'] ?? '');
                $name = sanitize_text_field($t_item['name'] ?? $slug);
                if ('' === $slug) {
                    continue;
                }
                $existing = get_term_by('slug', $slug, $tax);
                if (!$existing) {
                    $parent_id = 0;
                    if (!empty($t_item['parent_slug'])) {
                        $pt = get_term_by('slug', sanitize_title($t_item['parent_slug']), $tax);
                        if ($pt && !is_wp_error($pt)) {
                            $parent_id = (int) $pt->term_id;
                        }
                    }
                    $res = wp_insert_term($name, $tax, [
                        'slug' => $slug,
                        'description' => (string) ($t_item['description'] ?? ''),
                        'parent' => $parent_id,
                    ]);
                    if (!is_wp_error($res)) {
                        $stats['terms_created']++;
                    }
                }
            }
        }
    }

    // 2. Import Core Pages & Page Templates
    $page_slug_to_id = [];
    if (!empty($opts['pages']) && !empty($data['pages']) && is_array($data['pages'])) {
        // First pass: create/update pages
        foreach ($data['pages'] as $p_item) {
            $slug = sanitize_title($p_item['slug'] ?? '');
            if ('' === $slug) {
                continue;
            }
            $existing = get_page_by_path($slug, OBJECT, 'page');
            $post_args = [
                'post_type' => 'page',
                'post_name' => $slug,
                'post_title' => (string) ($p_item['title'] ?? ucfirst($slug)),
                'post_content' => (string) ($p_item['content'] ?? ''),
                'post_excerpt' => (string) ($p_item['excerpt'] ?? ''),
                'post_status' => 'publish',
                'menu_order' => (int) ($p_item['menu_order'] ?? 0),
            ];

            if ($existing) {
                $page_id = (int) $existing->ID;
                if (!empty($opts['overwrite'])) {
                    $post_args['ID'] = $page_id;
                    wp_update_post($post_args);
                    $stats['pages_updated']++;
                }
            } else {
                $page_id = (int) wp_insert_post($post_args);
                if ($page_id > 0) {
                    $stats['pages_created']++;
                }
            }

            if ($page_id > 0) {
                $page_slug_to_id[$slug] = $page_id;
                $template = (string) ($p_item['template'] ?? '');
                if ('' !== $template && 'default' !== $template) {
                    update_post_meta($page_id, '_wp_page_template', $template);
                }
            }
        }

        // Second pass: resolve page parents
        foreach ($data['pages'] as $p_item) {
            $slug = sanitize_title($p_item['slug'] ?? '');
            $parent_slug = sanitize_title($p_item['parent_slug'] ?? '');
            if ('' !== $parent_slug && isset($page_slug_to_id[$slug], $page_slug_to_id[$parent_slug])) {
                wp_update_post([
                    'ID' => $page_slug_to_id[$slug],
                    'post_parent' => $page_slug_to_id[$parent_slug],
                ]);
            }
        }
    }

    // 3. Import All Tools (CPT: tool) with shortcodes, categories, tags & Font Awesome icons
    if (!empty($opts['tools']) && !empty($data['tools']) && is_array($data['tools'])) {
        foreach ($data['tools'] as $t_item) {
            $slug = sanitize_title($t_item['slug'] ?? '');
            if ('' === $slug) {
                continue;
            }
            $existing = get_page_by_path($slug, OBJECT, 'tool');
            $post_args = [
                'post_type' => 'tool',
                'post_name' => $slug,
                'post_title' => (string) ($t_item['title'] ?? ucfirst($slug)),
                'post_content' => (string) ($t_item['content'] ?? ''),
                'post_excerpt' => (string) ($t_item['excerpt'] ?? ''),
                'post_status' => 'publish',
                'menu_order' => (int) ($t_item['menu_order'] ?? 0),
            ];

            if ($existing) {
                $tool_id = (int) $existing->ID;
                if (!empty($opts['overwrite'])) {
                    $post_args['ID'] = $tool_id;
                    wp_update_post($post_args);
                    $stats['tools_updated']++;
                }
            } else {
                $tool_id = (int) wp_insert_post($post_args);
                if ($tool_id > 0) {
                    $stats['tools_created']++;
                }
            }

            if ($tool_id > 0) {
                // Assign categories & tags
                if (!empty($t_item['categories']) && is_array($t_item['categories'])) {
                    $cat_ids = [];
                    foreach ($t_item['categories'] as $cslug) {
                        $term = get_term_by('slug', sanitize_title($cslug), 'tool_category');
                        if ($term && !is_wp_error($term)) {
                            $cat_ids[] = (int) $term->term_id;
                        }
                    }
                    if (!empty($cat_ids)) {
                        wp_set_object_terms($tool_id, $cat_ids, 'tool_category', false);
                    }
                }
                if (!empty($t_item['tags']) && is_array($t_item['tags'])) {
                    wp_set_object_terms($tool_id, array_map('sanitize_title', $t_item['tags']), 'tool_tag', false);
                }

                // Restore custom meta (icon, keywords, path, source_id, view_count)
                if (!empty($t_item['meta']) && is_array($t_item['meta'])) {
                    foreach ($t_item['meta'] as $mk => $mv) {
                        if (!empty($opts['overwrite']) || '' === get_post_meta($tool_id, $mk, true)) {
                            update_post_meta($tool_id, $mk, $mv);
                        }
                    }
                }
            }
        }
    }

    // 4. Import Blog Posts (if any exist in demo-data.json)
    if (!empty($opts['posts']) && !empty($data['posts']) && is_array($data['posts'])) {
        foreach ($data['posts'] as $bp_item) {
            $slug = sanitize_title($bp_item['slug'] ?? '');
            if ('' === $slug) {
                continue;
            }
            $existing = get_page_by_path($slug, OBJECT, 'post');
            if (!$existing) {
                $bp_id = (int) wp_insert_post([
                    'post_type' => 'post',
                    'post_name' => $slug,
                    'post_title' => (string) ($bp_item['title'] ?? ''),
                    'post_content' => (string) ($bp_item['content'] ?? ''),
                    'post_excerpt' => (string) ($bp_item['excerpt'] ?? ''),
                    'post_status' => 'publish',
                ]);
                if ($bp_id > 0) {
                    $stats['posts_created']++;
                    if (!empty($bp_item['categories']) && is_array($bp_item['categories'])) {
                        $cat_ids = [];
                        foreach ($bp_item['categories'] as $cname) {
                            $term = term_exists($cname, 'category');
                            if (!$term) {
                                $term = wp_insert_term($cname, 'category');
                            }
                            if (!is_wp_error($term) && isset($term['term_id'])) {
                                $cat_ids[] = (int) $term['term_id'];
                            }
                        }
                        if (!empty($cat_ids)) {
                            wp_set_post_categories($bp_id, $cat_ids);
                        }
                    }
                }
            }
        }
    }

    // 5. Import Navigation Menus & Assign Theme Locations
    if (!empty($opts['menus']) && !empty($data['menus']) && is_array($data['menus'])) {
        $locations = get_nav_menu_locations();
        if (!is_array($locations)) {
            $locations = [];
        }

        foreach ($data['menus'] as $menu_def) {
            $menu_name = sanitize_text_field($menu_def['name'] ?? 'ToolZebra Main Menu');
            $existing_menu = wp_get_nav_menu_object($menu_name);
            if ($existing_menu) {
                wp_delete_nav_menu($existing_menu->term_id);
            }

            $menu_id = wp_create_nav_menu($menu_name);
            if (is_wp_error($menu_id)) {
                continue;
            }

            $source_to_new_item = [];
            $items = isset($menu_def['items']) && is_array($menu_def['items']) ? $menu_def['items'] : [];
            usort($items, static function ($a, $b) {
                return ((int) ($a['order'] ?? 0)) <=> ((int) ($b['order'] ?? 0));
            });

            foreach ($items as $it) {
                $parent_src = (int) ($it['parent_source_id'] ?? 0);
                $parent_new_id = ($parent_src > 0 && isset($source_to_new_item[$parent_src]))
                    ? $source_to_new_item[$parent_src]
                    : 0;

                $item_args = [
                    'menu-item-title' => (string) ($it['title'] ?? ''),
                    'menu-item-status' => 'publish',
                    'menu-item-position' => (int) ($it['order'] ?? 0),
                    'menu-item-parent-id' => $parent_new_id,
                    'menu-item-target' => (string) ($it['target'] ?? ''),
                    'menu-item-classes' => !empty($it['classes']) ? implode(' ', (array) $it['classes']) : '',
                ];

                $type = (string) ($it['type'] ?? 'custom');
                $object = (string) ($it['object'] ?? 'custom');
                $obj_slug = sanitize_title($it['object_slug'] ?? '');

                if ('post_type' === $type && '' !== $obj_slug) {
                    $target_post = get_page_by_path($obj_slug, OBJECT, $object);
                    if (!$target_post) {
                        continue;
                    }
                    $item_args['menu-item-type'] = 'post_type';
                    $item_args['menu-item-object'] = $object;
                    $item_args['menu-item-object-id'] = (int) $target_post->ID;
                } elseif ('taxonomy' === $type && '' !== $obj_slug) {
                    $target_term = get_term_by('slug', $obj_slug, $object);
                    if (!$target_term || is_wp_error($target_term)) {
                        continue;
                    }
                    $item_args['menu-item-type'] = 'taxonomy';
                    $item_args['menu-item-object'] = $object;
                    $item_args['menu-item-object-id'] = (int) $target_term->term_id;
                } else {
                    $item_args['menu-item-type'] = 'custom';
                    $item_args['menu-item-url'] = (string) ($it['url'] ?? '#');
                }

                $new_item_id = wp_update_nav_menu_item($menu_id, 0, $item_args);
                if (!is_wp_error($new_item_id) && $new_item_id > 0) {
                    $src_id = (int) ($it['source_id'] ?? 0);
                    if ($src_id > 0) {
                        $source_to_new_item[$src_id] = (int) $new_item_id;
                    }
                    if (!empty($it['mega_menu'])) {
                        update_post_meta($new_item_id, '_toolnest_mega_menu', '1');
                    }
                }
            }

            if (!empty($menu_def['locations']) && is_array($menu_def['locations'])) {
                foreach ($menu_def['locations'] as $loc) {
                    $locations[sanitize_key($loc)] = (int) $menu_id;
                }
            }
            $stats['menus_imported']++;
        }

        set_theme_mod('nav_menu_locations', $locations);
    }

    // 6. Import Sidebars & Custom Widgets (Resolving Slugs -> New Post IDs)
    if (!empty($opts['widgets']) && !empty($data['sidebars']) && is_array($data['sidebars'])) {
        $sidebars_widgets = get_option('sidebars_widgets', []);
        if (!is_array($sidebars_widgets)) {
            $sidebars_widgets = [];
        }

        foreach ($data['sidebars'] as $sidebar_id => $widgets_list) {
            if (!is_array($widgets_list)) {
                continue;
            }
            $new_sidebar_entries = [];

            foreach ($widgets_list as $w_def) {
                $id_base = sanitize_key($w_def['id_base'] ?? '');
                if ('' === $id_base) {
                    continue;
                }
                $settings = isset($w_def['settings']) && is_array($w_def['settings']) ? $w_def['settings'] : [];

                // Resolve portable slugs back into newly created Post IDs
                if (isset($settings['selected_tool_slugs']) && is_array($settings['selected_tool_slugs'])) {
                    $resolved_ids = [];
                    foreach ($settings['selected_tool_slugs'] as $tslug) {
                        $tp = get_page_by_path(sanitize_title($tslug), OBJECT, 'tool');
                        if ($tp) {
                            $resolved_ids[] = (int) $tp->ID;
                        }
                    }
                    $settings['selected_tools'] = $resolved_ids;
                    unset($settings['selected_tool_slugs']);
                }

                if (isset($settings['selected_page_slugs']) && is_array($settings['selected_page_slugs'])) {
                    $resolved_ids = [];
                    foreach ($settings['selected_page_slugs'] as $pslug) {
                        $pp = get_page_by_path(sanitize_title($pslug), OBJECT, 'page');
                        if ($pp) {
                            $resolved_ids[] = (int) $pp->ID;
                        }
                    }
                    $settings['selected_pages'] = $resolved_ids;
                    unset($settings['selected_page_slugs']);
                }

                $option_name = 'widget_' . $id_base;
                $instances = get_option($option_name, []);
                if (!is_array($instances)) {
                    $instances = [];
                }
                $numeric_keys = array_filter(array_keys($instances), 'is_int');
                $next_num = !empty($numeric_keys) ? (max($numeric_keys) + 1) : 2;

                $instances[$next_num] = $settings;
                $instances['_multiwidget'] = 1;
                update_option($option_name, $instances);

                $new_sidebar_entries[] = $id_base . '-' . $next_num;
                $stats['widgets_imported']++;
            }

            $sidebars_widgets[$sidebar_id] = $new_sidebar_entries;
        }

        update_option('sidebars_widgets', $sidebars_widgets);
    }

    // 7. Site Reading, Branding & Permalink Settings
    if (!empty($opts['settings']) && !empty($data['options']) && is_array($data['options'])) {
        $site_opts = $data['options'];

        if (!empty($site_opts['blogname'])) {
            update_option('blogname', sanitize_text_field($site_opts['blogname']));
        }
        if (isset($site_opts['blogdescription'])) {
            update_option('blogdescription', sanitize_text_field($site_opts['blogdescription']));
        }
        if (!empty($site_opts['posts_per_page'])) {
            update_option('posts_per_page', absint($site_opts['posts_per_page']));
        }

        $front_slug = sanitize_title($site_opts['front_page_slug'] ?? 'home');
        $front_page = get_page_by_path($front_slug, OBJECT, 'page');
        if ($front_page) {
            update_option('show_on_front', 'page');
            update_option('page_on_front', (int) $front_page->ID);
        }

        if (!empty($site_opts['posts_page_slug'])) {
            $posts_page = get_page_by_path(sanitize_title($site_opts['posts_page_slug']), OBJECT, 'page');
            if ($posts_page) {
                update_option('page_for_posts', (int) $posts_page->ID);
            }
        }

        $permalink = !empty($site_opts['permalink_structure']) ? (string) $site_opts['permalink_structure'] : '/%postname%/';
        update_option('permalink_structure', $permalink);
        global $wp_rewrite;
        if ($wp_rewrite instanceof WP_Rewrite) {
            $wp_rewrite->set_permalink_structure($permalink);
        }
        flush_rewrite_rules(true);
        $stats['settings_updated'] = true;
    }

    update_option('toolnest_demo_imported_at', current_time('mysql'));

    return $stats;
}

/**
 * Register the Appearance -> Import Demo Data admin page.
 */
function toolnest_register_demo_importer_page()
{
    add_theme_page(
        __('Import Demo Data', 'toolnest'),
        __('Import Demo Data', 'toolnest'),
        'manage_options',
        'toolzebra-demo-importer',
        'toolnest_render_demo_importer_page'
    );
}
add_action('admin_menu', 'toolnest_register_demo_importer_page');

/**
 * Show a helpful one-time admin notice on fresh installs that don't have tools yet.
 */
function toolnest_demo_importer_admin_notice()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $screen = function_exists('get_current_screen') ? get_current_screen() : null;
    if ($screen && 'appearance_page_toolzebra-demo-importer' === $screen->id) {
        return;
    }
    if (get_option('toolnest_demo_notice_dismissed')) {
        return;
    }

    $tool_counts = wp_count_posts('tool');
    $published_tools = ($tool_counts && isset($tool_counts->publish)) ? (int) $tool_counts->publish : 0;
    if ($published_tools >= 5) {
        return;
    }

    $import_url = admin_url('themes.php?page=toolzebra-demo-importer');
    $dismiss_url = wp_nonce_url(add_query_arg('tn_dismiss_demo_notice', '1'), 'tn_dismiss_demo_notice');
    ?>
    <div class="notice notice-info is-dismissible">
        <p>
            <strong><?php esc_html_e('Welcome to ToolZebra!', 'toolnest'); ?></strong>
            <?php esc_html_e('Want your site to look exactly like the complete demo with all 42 tools, pages, mega menu, and widgets?', 'toolnest'); ?>
            <a href="<?php echo esc_url($import_url); ?>" class="button button-primary" style="margin-left:8px;">
                <?php esc_html_e('One-Click Import Demo Data', 'toolnest'); ?>
            </a>
            <a href="<?php echo esc_url($dismiss_url); ?>" style="margin-left:10px;text-decoration:none;">
                <?php esc_html_e('Dismiss', 'toolnest'); ?>
            </a>
        </p>
    </div>
    <?php
}
add_action('admin_notices', 'toolnest_demo_importer_admin_notice');

/**
 * Handle dismissing the welcome admin notice.
 */
function toolnest_handle_dismiss_demo_notice()
{
    if (isset($_GET['tn_dismiss_demo_notice']) && current_user_can('manage_options')) {
        check_admin_referer('tn_dismiss_demo_notice');
        update_option('toolnest_demo_notice_dismissed', '1');
        wp_safe_redirect(remove_query_arg(['tn_dismiss_demo_notice', '_wpnonce']));
        exit;
    }
}
add_action('admin_init', 'toolnest_handle_dismiss_demo_notice');

/**
 * Render the Appearance -> Import Demo Data admin UI and handle form submissions.
 */
function toolnest_render_demo_importer_page()
{
    if (!current_user_can('manage_options')) {
        wp_die(esc_html__('You do not have permission to access this page.', 'toolnest'));
    }

    $import_result = null;
    $export_message = '';
    $error_message = '';

    // Handle One-Click Demo Import submission
    if (isset($_POST['tn_run_demo_import'])) {
        check_admin_referer('tn_demo_import_action', 'tn_demo_import_nonce');
        $flags = [
            'pages' => !empty($_POST['import_pages']),
            'tools' => !empty($_POST['import_tools']),
            'posts' => !empty($_POST['import_posts']),
            'menus' => !empty($_POST['import_menus']),
            'widgets' => !empty($_POST['import_widgets']),
            'settings' => !empty($_POST['import_settings']),
            'overwrite' => !empty($_POST['import_overwrite']),
        ];
        $res = toolnest_run_demo_import($flags);
        if (is_wp_error($res)) {
            $error_message = $res->get_error_message();
        } else {
            $import_result = $res;
        }
    }

    // Handle Developer Export / Sync current site to inc/demo-data.json
    if (isset($_POST['tn_export_demo_snapshot'])) {
        check_admin_referer('tn_demo_export_action', 'tn_demo_export_nonce');
        $snapshot = toolnest_build_current_site_demo_snapshot();
        $json = wp_json_encode($snapshot, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $written = @file_put_contents(toolnest_demo_data_file_path(), (string) $json);
        if (false === $written) {
            $error_message = __('Could not write inc/demo-data.json. Please check folder permissions.', 'toolnest');
        } else {
            $export_message = sprintf(
                /* translators: 1: tool count, 2: page count, 3: file size in KB */
                __('Updated inc/demo-data.json from this site (%1$d tools, %2$d pages, %3$s KB).', 'toolnest'),
                count($snapshot['tools']),
                count($snapshot['pages']),
                number_format($written / 1024, 1)
            );
        }
    }

    $demo = toolnest_load_demo_data();
    $has_demo = !is_wp_error($demo);
    $pages_count = $has_demo ? count($demo['pages'] ?? []) : 0;
    $tools_count = $has_demo ? count($demo['tools'] ?? []) : 0;
    $cats_count = $has_demo ? count($demo['taxonomies']['tool_category'] ?? []) : 0;
    $menus_count = $has_demo ? count($demo['menus'] ?? []) : 0;
    $sidebars_count = $has_demo ? count($demo['sidebars'] ?? []) : 0;
    $exported_at = $has_demo && !empty($demo['exported_at']) ? $demo['exported_at'] : '';
    ?>
    <div class="wrap">
        <h1 style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
            <span class="dashicons dashicons-download" style="font-size:28px;width:28px;height:28px;color:#2563eb;"></span>
            <?php esc_html_e('ToolZebra — One-Click Demo Data Importer', 'toolnest'); ?>
        </h1>
        <p style="font-size:14px;color:#475569;max-width:760px;">
            <?php esc_html_e('Recreate the complete ToolZebra website layout on any WordPress installation in a single click — zero external plugins required.', 'toolnest'); ?>
        </p>

        <?php if ('' !== $error_message) : ?>
            <div class="notice notice-error"><p><strong><?php echo esc_html($error_message); ?></strong></p></div>
        <?php endif; ?>

        <?php if ('' !== $export_message) : ?>
            <div class="notice notice-success"><p><strong><?php echo esc_html($export_message); ?></strong></p></div>
        <?php endif; ?>

        <?php if (is_array($import_result)) : ?>
            <div class="notice notice-success" style="padding:12px 16px;">
                <p style="margin:0 0 6px;font-size:15px;"><strong><?php esc_html_e('Demo Data Imported Successfully!', 'toolnest'); ?></strong></p>
                <p style="margin:0;">
                    <?php
                    printf(
                        esc_html__('Created %1$d categories, %2$d pages (%3$d updated), %4$d tools (%5$d updated), %6$d menus, and %7$d sidebar widgets. Permalinks & static homepage have been configured.', 'toolnest'),
                        (int) $import_result['terms_created'],
                        (int) $import_result['pages_created'],
                        (int) $import_result['pages_updated'],
                        (int) $import_result['tools_created'],
                        (int) $import_result['tools_updated'],
                        (int) $import_result['menus_imported'],
                        (int) $import_result['widgets_imported']
                    );
                    ?>
                </p>
                <p style="margin:10px 0 0;">
                    <a href="<?php echo esc_url(home_url('/')); ?>" target="_blank" class="button button-primary">
                        <?php esc_html_e('View Live Site', 'toolnest'); ?> &rarr;
                    </a>
                </p>
            </div>
        <?php endif; ?>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px;margin-top:20px;max-width:1100px;">
            <!-- Card 1: One-Click Import -->
            <div style="background:#fff;border:1px solid #dcdcde;border-radius:10px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,.04);">
                <h2 style="margin-top:0;font-size:18px;"><?php esc_html_e('1. Import Complete Demo Site', 'toolnest'); ?></h2>
                <?php if ($has_demo) : ?>
                    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0;">
                        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
                            <div style="font-size:22px;font-weight:700;color:#2563eb;"><?php echo esc_html((string) $tools_count); ?></div>
                            <div style="font-size:12px;color:#64748b;"><?php esc_html_e('Tools', 'toolnest'); ?></div>
                        </div>
                        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
                            <div style="font-size:22px;font-weight:700;color:#2563eb;"><?php echo esc_html((string) $pages_count); ?></div>
                            <div style="font-size:12px;color:#64748b;"><?php esc_html_e('Pages', 'toolnest'); ?></div>
                        </div>
                        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
                            <div style="font-size:22px;font-weight:700;color:#2563eb;"><?php echo esc_html((string) $cats_count); ?></div>
                            <div style="font-size:12px;color:#64748b;"><?php esc_html_e('Categories', 'toolnest'); ?></div>
                        </div>
                    </div>
                    <p style="font-size:12px;color:#64748b;margin-bottom:16px;">
                        <?php
                        printf(
                            esc_html__('Bundle: %1$d Navigation Menu • %2$d Widget Sidebars • Snapshot: %3$s', 'toolnest'),
                            (int) $menus_count,
                            (int) $sidebars_count,
                            esc_html($exported_at ? wp_date('M j, Y H:i', strtotime($exported_at)) : 'Ready')
                        );
                        ?>
                    </p>

                    <form method="post">
                        <?php wp_nonce_field('tn_demo_import_action', 'tn_demo_import_nonce'); ?>
                        <fieldset style="margin-bottom:16px;line-height:2;">
                            <label style="display:block;"><input type="checkbox" name="import_pages" value="1" checked> <?php esc_html_e('Core Pages & Templates (Home, All Tools, Blog, About, Contact, Legal)', 'toolnest'); ?></label>
                            <label style="display:block;"><input type="checkbox" name="import_tools" value="1" checked> <?php esc_html_e('All 42 Tools, Categories, Shortcodes & Font Awesome Icons', 'toolnest'); ?></label>
                            <label style="display:block;"><input type="checkbox" name="import_posts" value="1" checked> <?php esc_html_e('Sample Blog Posts (if included in snapshot)', 'toolnest'); ?></label>
                            <label style="display:block;"><input type="checkbox" name="import_menus" value="1" checked> <?php esc_html_e('Primary Navigation Menu & Explore Mega Menu', 'toolnest'); ?></label>
                            <label style="display:block;"><input type="checkbox" name="import_widgets" value="1" checked> <?php esc_html_e('All 5 Sidebar & Footer Widget Areas', 'toolnest'); ?></label>
                            <label style="display:block;"><input type="checkbox" name="import_settings" value="1" checked> <?php esc_html_e('Static Homepage, Site Branding & Permalinks (/%postname%/)', 'toolnest'); ?></label>
                            <hr style="margin:10px 0;">
                            <label style="display:block;color:#b45309;"><input type="checkbox" name="import_overwrite" value="1"> <?php esc_html_e('Overwrite existing pages/tools with matching slugs (safe by default if unchecked)', 'toolnest'); ?></label>
                        </fieldset>

                        <button type="submit" name="tn_run_demo_import" value="1" class="button button-primary button-hero" style="width:100%;text-align:center;">
                            <?php esc_html_e('Import Demo Data Now', 'toolnest'); ?>
                        </button>
                    </form>
                <?php else : ?>
                    <p style="color:#dc2626;"><?php echo esc_html($demo->get_error_message()); ?></p>
                <?php endif; ?>
            </div>

            <!-- Card 2: Export / Refresh Snapshot -->
            <div style="background:#fff;border:1px solid #dcdcde;border-radius:10px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,.04);">
                <h2 style="margin-top:0;font-size:18px;"><?php esc_html_e('2. Sync Demo Data from This Site', 'toolnest'); ?></h2>
                <p style="color:#475569;font-size:13.5px;line-height:1.6;">
                    <?php esc_html_e('Whenever you add new tools, publish blog guides, or rearrange menus and widgets on your development site, click below to refresh', 'toolnest'); ?>
                    <code>inc/demo-data.json</code>
                    <?php esc_html_e('before zipping the theme or pushing to GitHub.', 'toolnest'); ?>
                </p>
                <ul style="color:#475569;font-size:13px;list-style:disc;padding-left:20px;margin-bottom:20px;">
                    <li><?php esc_html_e('Automatically converts all widget Post IDs to portable slugs.', 'toolnest'); ?></li>
                    <li><?php esc_html_e('Preserves Explore Mega Menu hierarchy & custom Font Awesome icons.', 'toolnest'); ?></li>
                    <li><?php esc_html_e('Safe to re-run on live sites without creating duplicate entries.', 'toolnest'); ?></li>
                </ul>

                <form method="post">
                    <?php wp_nonce_field('tn_demo_export_action', 'tn_demo_export_nonce'); ?>
                    <button type="submit" name="tn_export_demo_snapshot" value="1" class="button button-secondary button-large" style="width:100%;text-align:center;">
                        <span class="dashicons dashicons-update" style="vertical-align:middle;margin-right:4px;"></span>
                        <?php esc_html_e('Update inc/demo-data.json from Current Site', 'toolnest'); ?>
                    </button>
                </form>
            </div>
        </div>
    </div>
    <?php
}


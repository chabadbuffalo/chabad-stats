<?php
/**
 * Plugin Name: Chabad Stats
 * Plugin URI: https://www.chabadbuffalo.com/apps/stats/
 * Description: See who is visiting your websites, as it happens: visitor activity, session replays, heatmaps, traffic sources, links, weekly emails and a phone app. Everything stays on your own server.
 * Version: 1.1.1
 * Requires at least: 6.0
 * Requires PHP: 8.0
 * Author: ChabadBuffalo.com
 * Author URI: https://www.chabadbuffalo.com/apps/
 * License: GPLv2 or later
 *
 * Files:
 *   base.php     sites, options, data folder (shared with c.php)
 *   net.php      the visitor's address, place and provider (shared with c.php);  geoip.php  keeps the location files fresh
 *   collect.php  the collector;  c.php  its light door;  t.js  the tracker;  recorder.js  the replay + heatmap recorder
 *   own.php      tables and the private data folder;  store.php  reads them;  data.php  builds visits, labels, totals
 *   apphost.php  the app on its own address (stats.yourdomain.org)
 *   front.php    the app at yoursite/stats and its sign-in;  setup.php  wp-admin → Chabad Stats → Sites & Setup
 *   api.php      REST routes cbv/v1/* for the app;  who.php  visit details and link clicks sent by t.js
 *   settings.php goals, visitor alerts, email reports, API keys, GiveWP donations
 *   more.php     links, pixels, boards, Google Search Console;  share.php  shared replays and visitor logs
 *   push.php     notifications;  pwa.php  the installable app;  bots.php  bot counts;  geo.php  cities on the map
 *   app.js, app.css, settings.js   the app itself
 */
if ( ! defined( 'ABSPATH' ) ) exit;
if ( defined( 'CBV_VER' ) ) return; // another copy of Chabad Stats is already running

define( 'CBV_VER', '1.1.1' );
define( 'CBV_DIR', __DIR__ );
define( 'CBV_FILE', __FILE__ );
require_once __DIR__ . '/base.php';
require_once __DIR__ . '/net.php';
require_once __DIR__ . '/collect.php';

/** The website's time zone (Settings → General). A fixed offset like UTC-5 becomes a zone browsers know. */
function cbv_tz_name() {
	$z = wp_timezone_string();
	if ( preg_match( '/^([+-])(\d\d):(\d\d)$/', $z, $m ) ) $z = '00' === $m[2] || '00' !== $m[3] ? 'UTC' : 'Etc/GMT' . ( '+' === $m[1] ? '-' : '+' ) . (int) $m[2];
	return $z ?: 'UTC';
}
define( 'CBV_TZ', cbv_tz_name() );
/** Where the app lives: yoursite/stats (the last part can be changed in Setup). */
define( 'CBV_SLUG', sanitize_title( (string) get_option( 'cbv_slug', 'stats' ) ) ?: 'stats' );
require_once __DIR__ . '/apphost.php';
define( 'CBV_URL', cbv_app_live() ? cbv_scheme() . '://' . cbv_app_host() : cbv_site_app() ); // or its own address (apphost.php)
define( 'CBV_PATH', cbv_on_app_host() ? '' : rtrim( (string) parse_url( cbv_site_app(), PHP_URL_PATH ), '/' ) );

/** Your sites with the names you gave them. */
function cbv_sites() {
	$sites = cbv_sites_base();
	$names = (array) get_option( 'cbv_site_names', array() );
	foreach ( $sites as $k => $s ) if ( ! empty( $names[ $k ] ) ) $sites[ $k ]['name'] = (string) $names[ $k ];
	return $sites;
}
/** The site this WordPress runs, or the first one. */
function cbv_home_site() {
	$h = cbv_bare( parse_url( home_url(), PHP_URL_HOST ) );
	$b = cbv_sites_base();
	foreach ( $b as $k => $s ) if ( cbv_bare( $s['host'] ) === $h ) return (string) $k;
	return (string) ( array_key_first( $b ) ?? '' );
}
function cbv_site_of_origin( $origin ) {
	$h = cbv_bare( parse_url( (string) $origin, PHP_URL_HOST ) );
	if ( '' === $h ) return '';
	foreach ( cbv_sites_base() as $k => $s ) if ( $h === cbv_bare( $s['host'] ) ) return (string) $k; // by address, not by the display name
	return '';
}

function cbv_t() {
	global $wpdb;
	return array( 'v' => $wpdb->prefix . 'cbv_visit', 'c' => $wpdb->prefix . 'cbv_click', 'g' => $wpdb->prefix . 'cbv_geo' );
}

/* ---------- install ---------- */
function cbv_install() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$t = cbv_t();
	$c = $wpdb->get_charset_collate();
	dbDelta( "CREATE TABLE {$t['v']} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  site varchar(8) NOT NULL DEFAULT '',
  sess char(36) NOT NULL DEFAULT '',
  visit char(36) NOT NULL DEFAULT '',
  vid varchar(40) NOT NULL DEFAULT '',
  ip varchar(45) NOT NULL DEFAULT '',
  asn int(10) unsigned NOT NULL DEFAULT 0,
  isp varchar(160) NOT NULL DEFAULT '',
  browser varchar(80) NOT NULL DEFAULT '',
  os varchar(80) NOT NULL DEFAULT '',
  model varchar(80) NOT NULL DEFAULT '',
  ua varchar(400) NOT NULL DEFAULT '',
  hits int(10) unsigned NOT NULL DEFAULT 1,
  created datetime NOT NULL,
  updated datetime NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY visit (visit),
  KEY sess (sess),
  KEY vid (vid),
  KEY ip (ip),
  KEY created (created)
) $c;" );
	dbDelta( "CREATE TABLE {$t['c']} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  site varchar(8) NOT NULL DEFAULT '',
  sess char(36) NOT NULL DEFAULT '',
  visit char(36) NOT NULL DEFAULT '',
  vid varchar(40) NOT NULL DEFAULT '',
  type varchar(10) NOT NULL DEFAULT '',
  url varchar(800) NOT NULL DEFAULT '',
  page varchar(600) NOT NULL DEFAULT '',
  created datetime NOT NULL,
  PRIMARY KEY  (id),
  KEY created (created),
  KEY visit (visit)
) $c;" );
	dbDelta( "CREATE TABLE {$t['g']} (
  k varchar(150) NOT NULL,
  lat float NOT NULL,
  lon float NOT NULL,
  pop int(10) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY  (k)
) $c;" );
	cbv_own_install();
	cbv_more_install();
	cbv_push_install();
	if ( ! get_option( 'cbv_first_day' ) ) update_option( 'cbv_first_day', wp_date( 'Y-m-d', null, cbv_tz() ), true );
	if ( ! cbv_sites_base() ) cbv_site_add( home_url( '/' ) );
	update_option( 'cbv_db', CBV_VER, false );
}
register_activation_hook( __FILE__, function () {
	cbv_data_make();
	if ( ! get_option( 'cbv_slug' ) ) update_option( 'cbv_slug', get_page_by_path( 'stats' ) ? 'chabad-stats' : 'stats', true );
	cbv_install();
} );
register_deactivation_hook( __FILE__, function () {
	foreach ( array( 'cbv_daily', 'cbv_alert_tick', 'cbv_report_tick', 'cbv_geoip_weekly', 'cbv_geoip_first', 'cbv_places_first' ) as $h ) wp_clear_scheduled_hook( $h );
} );
add_action( 'init', function () {
	if ( get_option( 'cbv_db' ) !== CBV_VER ) { cbv_data_make(); cbv_install(); }
	if ( get_option( 'cbv_tz_used' ) !== CBV_TZ ) { cbv_days_flush(); delete_transient( 'cbv_projects' ); update_option( 'cbv_tz_used', CBV_TZ, true ); } // days start at another hour now
}, 0 );

/* ---------- who may use the app ---------- */
function cbv_can_wp() { return current_user_can( 'manage_options' ) || ( cbv_opt( 'editors' ) && current_user_can( 'edit_others_posts' ) ); }
function cbv_can() {
	if ( cbv_can_wp() || cbv_team_can() ) return true;
	return function_exists( 'cbm_can' ) && cbm_can(); // Chabad Mail's team login, when that plugin is here too
}

// Never cache anything under cbv/v1.
add_filter( 'rest_send_nocache_headers', function ( $v ) {
	return false !== strpos( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), 'cbv/v1' ) ? true : $v;
} );
add_filter( 'rest_post_dispatch', function ( $res, $server, $req ) {
	if ( 0 === strpos( $req->get_route(), '/cbv/v1' ) && $res instanceof WP_REST_Response ) {
		$res->header( 'Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0, private' );
		$res->header( 'X-Robots-Tag', 'noindex, nofollow' );
	}
	return $res;
}, 10, 3 );

/** The collector's second door (see collect.php). */
add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/c', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => function ( WP_REST_Request $q ) {
		list( $a, $code ) = cbv_collect( (string) $q['a'] );
		return new WP_REST_Response( $a, $code );
	} ) );
} );

/* ---------- the tracker on this WordPress site ---------- */
function cbv_tag( $site ) {
	$s = cbv_sites_base()[ $site ] ?? null;
	if ( ! $s ) return '';
	return '<script defer src="' . esc_url( plugins_url( 't.js', CBV_FILE ) . '?ver=' . CBV_VER ) . '" data-cbs="' . esc_attr( $s['id'] ) . '" data-host="' . esc_attr( cbv_bare( $s['host'] ) ) . '" data-api="' . esc_url( rest_url( 'cbv/v1/' ) ) . '" data-gpc="' . ( cbv_opt( 'gpc' ) ? 1 : 0 ) . '" data-cfasync="false" data-no-optimize="1" data-no-defer="1" data-no-minify="1"></script>';
}
add_action( 'wp_footer', function () {
	if ( ! cbv_opt( 'auto' ) || is_preview() || is_customize_preview() ) return;
	if ( cbv_opt( 'staff' ) && current_user_can( 'edit_posts' ) ) return;
	$k = cbv_site_of_origin( home_url() );
	if ( $k ) echo cbv_tag( $k ) . "\n";
}, 5 );

/* ---------- wp-admin → Chabad Stats ---------- */
add_action( 'admin_menu', function () {
	$cap = cbv_opt( 'editors' ) ? 'edit_others_posts' : 'manage_options';
	add_menu_page( 'Chabad Stats', 'Chabad Stats', $cap, 'chabad-stats', function () {
		echo '<div id="cbv-app" class="cbv cbv-admin"><div class="cbv-loading">Loading visitors…</div></div>';
	}, 'dashicons-chart-area', 4 );
	add_submenu_page( 'chabad-stats', 'Chabad Stats', 'Visitors', $cap, 'chabad-stats' );
	add_submenu_page( 'chabad-stats', 'Sites & Setup', 'Sites & Setup', 'manage_options', 'chabad-stats-setup', 'cbv_setup_page' );
} );
add_filter( 'admin_body_class', function ( $c ) {
	return ( isset( $_GET['page'] ) && 'chabad-stats' === $_GET['page'] ) ? $c . ' cbv-body ' : $c;
} );
add_action( 'admin_enqueue_scripts', function ( $hook ) {
	if ( 'toplevel_page_chabad-stats' !== $hook ) return;
	nocache_headers();
	$u = plugin_dir_url( __FILE__ );
	wp_enqueue_style( 'cbv', $u . 'app.css', array(), filemtime( CBV_DIR . '/app.css' ) );
	wp_enqueue_script( 'cbv-settings', $u . 'settings.js', array(), filemtime( CBV_DIR . '/settings.js' ), true );
	wp_enqueue_script( 'cbv', $u . 'app.js', array( 'cbv-settings' ), filemtime( CBV_DIR . '/app.js' ), true );
	wp_add_inline_script( 'cbv', 'var CBV = ' . wp_json_encode( cbv_boot( array( 'nonce' => wp_create_nonce( 'wp_rest' ), 'inAdmin' => 1 ) ) ) . ';', 'before' );
} );
add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), function ( $l ) {
	array_unshift( $l, '<a href="' . esc_url( admin_url( 'admin.php?page=chabad-stats-setup' ) ) . '">Setup</a>' );
	return $l;
} );

function cbv_boot( $extra ) {
	$sites = array();
	foreach ( cbv_sites() as $k => $s ) $sites[] = array( 'k' => $k, 'name' => $s['name'], 'id' => $s['id'], 'host' => $s['host'] );
	return apply_filters( 'cbv_boot', array_merge( array(
		'root'  => esc_url_raw( cbv_rest() ),
		'asset' => cbv_asset( '' ),
		'host'  => preg_replace( '#^https?://#', '', CBV_URL ),
		'setup' => current_user_can( 'manage_options' ) ? admin_url( 'admin.php?page=chabad-stats-setup' ) : '',
		'home'  => cbv_home_site(),
		'sites' => $sites,
		'tz'    => CBV_TZ,
		'first' => cbv_first_day(),
		'keep'  => (int) cbv_opt( 'keep' ),
		'skip'  => array_map( 'strtolower', (array) cbv_opt( 'skip_places' ) ),
		'today' => wp_date( 'Y-m-d', null, cbv_tz() ),
		'leaflet' => array( 'css' => 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css', 'js' => 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js' ),
		'chart' => 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js',
	), $extra ) );
}
function cbv_asset( $f ) { return plugin_dir_url( CBV_FILE ) . $f; }

foreach ( array( 'own', 'store', 'data', 'api', 'who', 'geoip', 'geo', 'bots', 'settings', 'more', 'push', 'share', 'pwa', 'front', 'setup' ) as $cbv_f ) require_once __DIR__ . "/$cbv_f.php";

<?php
/**
 * Links (yoursite/stats/q/name: counts clicks, then sends the visitor on), pixels (…/p/name.gif: counts views of an email or of a page
 * elsewhere), boards (saved pages of panels), and Google Search Console queries.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_more_t() { global $wpdb; return array( 'link' => $wpdb->prefix . 'cbv_link', 'lhit' => $wpdb->prefix . 'cbv_lhit' ); }
function cbv_more_install() {
	global $wpdb;
	$t = cbv_more_t(); $c = $wpdb->get_charset_collate();
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$t['link']} ( id int unsigned NOT NULL AUTO_INCREMENT, kind char(1) NOT NULL DEFAULT 'l', slug varchar(40) NOT NULL, name varchar(120) NOT NULL DEFAULT '', url varchar(1000) NOT NULL DEFAULT '',
	  created int unsigned NOT NULL DEFAULT 0, PRIMARY KEY (id), UNIQUE KEY slug (kind, slug) ) $c" );
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$t['lhit']} ( id bigint unsigned NOT NULL AUTO_INCREMENT, link int unsigned NOT NULL, t bigint NOT NULL, ip varchar(45) NOT NULL DEFAULT '', cc char(2) NOT NULL DEFAULT '', rg varchar(10) NOT NULL DEFAULT '',
	  ct varchar(80) NOT NULL DEFAULT '', browser varchar(30) NOT NULL DEFAULT '', os varchar(30) NOT NULL DEFAULT '', device varchar(10) NOT NULL DEFAULT '', rd varchar(190) NOT NULL DEFAULT '', PRIMARY KEY (id), KEY link_t (link, t) ) $c" );
}

add_action( 'rest_api_init', function () {
	$r = function ( $route, $method, $cb ) { register_rest_route( 'cbv/v1', $route, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => 'cbv_can' ) ); };
	$r( '/links', 'GET', 'cbv_r_links' );
	$r( '/links', 'POST', 'cbv_r_links_save' );
	$r( '/linkstats', 'GET', 'cbv_r_linkstats' );
	$r( '/boards', 'GET', 'cbv_r_boards' );
	$r( '/boards', 'POST', 'cbv_r_boards_save' );
	$r( '/gsc', 'GET', 'cbv_r_gsc' );
} );
/* ---------- links + pixels ---------- */
function cbv_link_base() { return CBV_URL; }
/** kinds: l = short link (/q/), p = pixel (/p/….gif), r = shared replay, v = shared visitor log (the last two: share.php, address in url) */
function cbv_link_href( $r ) { return in_array( $r['kind'], array( 'r', 'v' ), true ) ? (string) $r['url'] : cbv_link_base() . ( 'p' === $r['kind'] ? '/p/' . $r['slug'] . '.gif' : '/q/' . $r['slug'] ); }
function cbv_r_links() {
	global $wpdb;
	$t = cbv_more_t();
	$d7 = ( time() - 7 * DAY_IN_SECONDS ) * 1000;
	$rows = $wpdb->get_results( $wpdb->prepare( "SELECT l.id, l.kind, l.slug, l.name, l.url, l.created, COUNT(h.id) n, COUNT(DISTINCT h.ip) u, COALESCE(SUM(h.t >= %d), 0) w, MAX(h.t) last
		FROM {$t['link']} l LEFT JOIN {$t['lhit']} h ON h.link = l.id GROUP BY l.id ORDER BY l.created DESC", $d7 ), ARRAY_A );
	foreach ( $rows as &$r ) { foreach ( array( 'id', 'created', 'n', 'u', 'w' ) as $k ) $r[ $k ] = (int) $r[ $k ]; $r['last'] = (int) $r['last']; $r['href'] = cbv_link_href( $r ); }
	return array( 'rows' => $rows, 'base' => cbv_link_base() );
}
function cbv_r_links_save( WP_REST_Request $q ) {
	global $wpdb;
	$t  = cbv_more_t()['link'];
	$b  = (array) $q->get_json_params();
	$id = (int) ( $b['id'] ?? 0 );
	if ( 'delete' === ( $b['op'] ?? '' ) ) { $wpdb->delete( $t, array( 'id' => $id ) ); $wpdb->delete( cbv_more_t()['lhit'], array( 'link' => $id ) ); return array( 'ok' => 1 ); }
	$kind = 'p' === ( $b['kind'] ?? 'l' ) ? 'p' : 'l';
	$name = substr( trim( sanitize_text_field( (string) ( $b['name'] ?? '' ) ) ), 0, 120 );
	$url  = 'l' === $kind ? esc_url_raw( trim( (string) ( $b['url'] ?? '' ) ), array( 'http', 'https' ) ) : '';
	$slug = strtolower( preg_replace( '/[^A-Za-z0-9_-]/', '', (string) ( $b['slug'] ?? '' ) ) );
	if ( '' === $name ) return new WP_Error( 'bad', 'Give it a name.', array( 'status' => 400 ) );
	if ( 'l' === $kind && ! $url ) return new WP_Error( 'bad', 'The address must start with https://', array( 'status' => 400 ) );
	if ( '' === $slug ) $slug = strtolower( wp_generate_password( 6, false, false ) );
	$slug = substr( $slug, 0, 40 );
	$dup  = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $t WHERE kind = %s AND slug = %s", $kind, $slug ) );
	if ( $dup && $dup !== $id ) return new WP_Error( 'dup', 'That short name is already used. Pick another.', array( 'status' => 400 ) );
	$row = array( 'kind' => $kind, 'slug' => $slug, 'name' => $name, 'url' => $url );
	if ( $id ) $wpdb->update( $t, $row, array( 'id' => $id ) ); else { $row['created'] = time(); $wpdb->insert( $t, $row ); $id = (int) $wpdb->insert_id; }
	return array( 'ok' => 1, 'id' => $id );
}
function cbv_r_linkstats( WP_REST_Request $q ) {
	global $wpdb;
	$t  = cbv_more_t();
	$id = (int) $q['id'];
	$l  = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t['link']} WHERE id = %d", $id ), ARRAY_A );
	if ( ! $l ) return new WP_Error( 'none', 'Not found', array( 'status' => 404 ) );
	$td = cbv_today();
	$f  = cbv_ymd( $q['from'], ( new DateTime( $td, cbv_tz() ) )->modify( '-29 days' )->format( 'Y-m-d' ) );
	$e  = cbv_ymd( $q['to'], $td );
	$hits = $wpdb->get_results( $wpdb->prepare( "SELECT t, ip, cc, rg, ct, browser, os, device, rd FROM {$t['lhit']} WHERE link = %d AND t >= %d AND t < %d ORDER BY t DESC LIMIT 20000", $id, cbv_day_ms( $f )[0], cbv_day_ms( $e )[1] ), ARRAY_N );
	foreach ( $hits as &$h ) $h[0] = (int) $h[0];
	$l['href'] = cbv_link_href( $l );
	return array( 'link' => $l, 'from' => $f, 'to' => $e, 'hits' => $hits );
}

/* ---------- boards ---------- */
function cbv_boards() {
	$b = get_option( 'cbv_boards' );
	if ( is_array( $b ) ) return $b;
	$p = function ( $t, $s, $w = 1 ) { return array( 't' => $t, 's' => $s, 'w' => $w ); };
	$h = cbv_home_site() ?: 'all';
	return array(
		array( 'id' => 'b1', 'n' => 'Dashboard', 'r' => '7d', 'p' => array( $p( 'tiles', $h, 2 ), $p( 'chart', $h, 2 ), $p( 'pages', $h ), $p( 'sources', $h ), $p( 'countries', $h ), $p( 'devices', $h ) ) ),
		array( 'id' => 'b2', 'n' => 'Ads & campaigns', 'r' => '30d', 'p' => array( $p( 'sources', 'all' ), $p( 'utm', 'all' ), $p( 'campaigns', 'all' ), $p( 'landing', 'all' ) ) ),
		array( 'id' => 'b3', 'n' => 'Events & conversions', 'r' => '30d', 'p' => array( $p( 'goals', 'all', 2 ), $p( 'events', 'all' ), $p( 'exits', 'all' ), $p( 'downloads', 'all' ) ) ),
	);
}
function cbv_r_boards() { return array( 'boards' => cbv_boards() ); }
function cbv_r_boards_save( WP_REST_Request $q ) {
	$in  = (array) ( $q->get_json_params()['boards'] ?? array() );
	$out = array();
	foreach ( array_slice( $in, 0, 40 ) as $b ) {
		if ( ! is_array( $b ) ) continue;
		$ps = array();
		foreach ( array_slice( (array) ( $b['p'] ?? array() ), 0, 30 ) as $x ) if ( is_array( $x ) ) $ps[] = array( 't' => preg_replace( '/[^a-z]/', '', (string) ( $x['t'] ?? '' ) ), 's' => preg_replace( '/[^a-z]/', '', (string) ( $x['s'] ?? 'all' ) ), 'w' => 2 === (int) ( $x['w'] ?? 1 ) ? 2 : 1 );
		$out[] = array( 'id' => preg_replace( '/[^A-Za-z0-9]/', '', (string) ( $b['id'] ?? '' ) ) ?: 'b' . wp_generate_password( 6, false, false ), 'n' => substr( sanitize_text_field( (string) ( $b['n'] ?? 'Board' ) ), 0, 60 ),
			'r' => preg_replace( '/[^a-z0-9]/', '', (string) ( $b['r'] ?? '7d' ) ), 'p' => $ps );
	}
	update_option( 'cbv_boards', $out, false );
	return array( 'ok' => 1, 'boards' => $out );
}

/* ---------- Google Search Console, through the Site Kit plugin if it is here and connected (this WordPress site only) ---------- */
/** The WordPress user whose Google sign-in Site Kit holds, 0 if none. */
function cbv_gsc_user() {
	global $wpdb;
	return (int) $wpdb->get_var( $wpdb->prepare( "SELECT user_id FROM {$wpdb->usermeta} WHERE meta_key = %s AND meta_value <> '' ORDER BY user_id LIMIT 1", $wpdb->get_blog_prefix() . 'googlesitekit_access_token' ) );
}
function cbv_r_gsc( WP_REST_Request $q ) {
	$site = (string) $q['site'];
	$home = cbv_home_site();
	if ( 'all' === $site || '' === $site ) $site = $home;
	if ( $site !== $home ) return array( 'ok' => 0, 'why' => 'Google searches are shown for this WordPress site only. Pick it, or All sites, at the top.' );
	$uid = defined( 'GOOGLESITEKIT_PLUGIN_MAIN_FILE' ) ? cbv_gsc_user() : 0;
	if ( ! $uid ) return array( 'ok' => 0, 'why' => 'To see what people type into Google, install Google’s free “Site Kit” plugin and connect Search Console in it.' );
	$td = cbv_today();
	$e  = cbv_ymd( $q['to'], $td );
	$f  = cbv_ymd( $q['from'], $e );
	$key = 'cbv_gsc_' . md5( "$site|$f|$e" );
	$c   = get_transient( $key );
	if ( is_array( $c ) ) return $c;
	$was = get_current_user_id();
	try {
		wp_set_current_user( $uid );
		$context = new \Google\Site_Kit\Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
		$options = new \Google\Site_Kit\Core\Storage\Options( $context );
		$uo      = new \Google\Site_Kit\Core\Storage\User_Options( $context, $uid );
		$auth    = new \Google\Site_Kit\Core\Authentication\Authentication( $context, $options, $uo );
		$modules = new \Google\Site_Kit\Core\Modules\Modules( $context, $options, $uo, $auth, new \Google\Site_Kit\Core\Assets\Assets( $context ) );
		$sc      = $modules->get_module( 'search-console' );
		$out     = array( 'ok' => 1, 'from' => $f, 'to' => $e, 'q' => array(), 'p' => array() );
		foreach ( array( 'q' => 'query', 'p' => 'page' ) as $k => $dim ) {
			$res = $sc->get_data( 'searchanalytics', array( 'startDate' => $f, 'endDate' => $e, 'dimensions' => array( $dim ), 'limit' => 500 ) );
			if ( is_wp_error( $res ) ) { wp_set_current_user( $was ); return array( 'ok' => 0, 'why' => 'Google did not answer: ' . $res->get_error_message() ); }
			foreach ( (array) $res as $row ) { $row = (array) $row; $out[ $k ][] = array( (string) $row['keys'][0], (int) $row['clicks'], (int) $row['impressions'], round( (float) $row['position'], 1 ) ); }
		}
	} catch ( \Throwable $x ) {
		wp_set_current_user( $was );
		return array( 'ok' => 0, 'why' => 'Search Console could not be read (' . $x->getMessage() . ').' );
	}
	wp_set_current_user( $was );
	set_transient( $key, $out, 3 * HOUR_IN_SECONDS );
	return $out;
}

/* ---------- opening a short link or a pixel (front.php) ---------- */
function cbv_link_open( $kind, $slug ) {
	global $wpdb;
	$row = $wpdb->get_row( $wpdb->prepare( 'SELECT url FROM ' . cbv_more_t()['link'] . ' WHERE kind = %s AND slug = %s', $kind, $slug ), ARRAY_A );
	if ( $row ) cbv_track_hit( $kind, $slug );
	if ( 'p' === $kind ) { header( 'Content-Type: image/gif' ); echo base64_decode( 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' ); exit; }
	if ( ! $row || ! preg_match( '#^https?://#i', (string) $row['url'] ) ) wp_die( 'This link does not exist.', 'Not found', array( 'response' => 404 ) );
	wp_redirect( $row['url'], 302, 'Chabad Stats' );
	exit;
}

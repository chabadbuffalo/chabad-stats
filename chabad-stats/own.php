<?php
/**
 * The recorder's own tables, the private data folder, and the list of sites.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/** Make the private folder: outside the public part of the website when the host allows it, else in wp-content under a name nobody can guess, with access blocked. */
function cbv_data_make() {
	if ( is_dir( CBV_DATA ) && is_writable( CBV_DATA ) ) return CBV_DATA;
	$have = (string) get_option( 'cbv_data_dir', '' );
	if ( $have && @is_dir( $have ) && @is_writable( $have ) ) return $have;
	$name = 'chabad-stats-data-' . strtolower( wp_generate_password( 16, false, false ) );
	foreach ( array( dirname( rtrim( ABSPATH, '/' ) ), WP_CONTENT_DIR ) as $base ) {
		if ( ! @is_writable( $base ) || ! @mkdir( "$base/$name", 0750 ) ) continue;
		@file_put_contents( "$base/$name/.htaccess", "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n" );
		@file_put_contents( "$base/$name/index.html", '' );
		update_option( 'cbv_data_dir', "$base/$name", true );
		return "$base/$name";
	}
	return '';
}

/** Add a site by its address. Returns its key, or '' if the address is not usable or already there. */
function cbv_site_add( $address, $name = '' ) {
	$address = trim( (string) $address );
	if ( ! preg_match( '#^https?://#i', $address ) ) $address = 'https://' . $address;
	$h = strtolower( (string) parse_url( $address, PHP_URL_HOST ) );
	if ( ! preg_match( '/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/', $h ) || ( false === strpos( $h, '.' ) && 'localhost' !== $h ) ) return '';
	$b = cbv_sites_base();
	foreach ( $b as $s ) if ( cbv_bare( $s['host'] ) === cbv_bare( $h ) ) return '';
	$n = (int) get_option( 'cbv_site_seq', 0 ); // keys are never used twice, so an old site's records cannot turn up under a new one
	update_option( 'cbv_site_seq', $n + 1, false );
	$k = 's' . chr( 97 + intdiv( $n, 26 ) % 26 ) . chr( 97 + $n % 26 );
	$b[ $k ] = array( 'id' => wp_generate_uuid4(), 'name' => '' !== trim( $name ) ? substr( sanitize_text_field( $name ), 0, 100 ) : cbv_bare( $h ), 'host' => $h );
	update_option( 'cbv_sites', $b, true );
	delete_transient( 'cbv_projects' );
	return $k;
}
/** Take a site off the list and delete everything recorded for it. */
function cbv_site_remove( $k ) {
	global $wpdb;
	$b = cbv_sites_base();
	if ( ! isset( $b[ $k ] ) ) return false;
	unset( $b[ $k ] );
	update_option( 'cbv_sites', $b, true );
	foreach ( array( cbv_own_t()['hit'], cbv_own_t()['sess'], cbv_own_t()['heat'], cbv_t()['v'], cbv_t()['c'] ) as $t ) $wpdb->delete( $t, array( 'site' => $k ) );
	foreach ( array( 'days', 'replays', 'bots' ) as $d ) cbv_rmdir( CBV_DATA . "/$d/$k" );
	delete_transient( 'cbv_projects' );
	return true;
}
function cbv_rmdir( $d ) {
	if ( ! is_dir( $d ) || is_link( $d ) ) return;
	foreach ( scandir( $d ) as $f ) if ( '.' !== $f && '..' !== $f ) { if ( is_dir( "$d/$f" ) && ! is_link( "$d/$f" ) ) cbv_rmdir( "$d/$f" ); else @unlink( "$d/$f" ); }
	@rmdir( $d );
}

function cbv_own_install() {
	global $wpdb;
	$t = cbv_own_t();
	$c = $wpdb->get_charset_collate();
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$t['hit']} (
  id bigint unsigned NOT NULL AUTO_INCREMENT, site varchar(8) NOT NULL, sess char(36) NOT NULL, visit char(36) NOT NULL, t bigint NOT NULL, type tinyint NOT NULL DEFAULT 1,
  path varchar(500) NOT NULL DEFAULT '', query varchar(500) NOT NULL DEFAULT '', title varchar(300) NOT NULL DEFAULT '', rd varchar(190) NOT NULL DEFAULT '', rp varchar(500) NOT NULL DEFAULT '', rq varchar(500) NOT NULL DEFAULT '',
  name varchar(60) NOT NULL DEFAULT '', data text NULL, PRIMARY KEY (id), KEY site_t (site, t), KEY visit (visit) ) $c" );
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$t['sess']} (
  visit char(36) NOT NULL, site varchar(8) NOT NULL, sess char(36) NOT NULL, vid varchar(40) NOT NULL DEFAULT '', t0 bigint NOT NULL, t1 bigint NOT NULL, views int NOT NULL DEFAULT 0,
  browser varchar(30) NOT NULL DEFAULT '', os varchar(30) NOT NULL DEFAULT '', device varchar(10) NOT NULL DEFAULT '', screen varchar(12) NOT NULL DEFAULT '', lang varchar(12) NOT NULL DEFAULT '',
  cc char(2) NOT NULL DEFAULT '', rg varchar(10) NOT NULL DEFAULT '', ct varchar(80) NOT NULL DEFAULT '', ip varchar(45) NOT NULL DEFAULT '',
  rp_t0 bigint NOT NULL DEFAULT 0, rp_ms int NOT NULL DEFAULT 0, rp_bytes int NOT NULL DEFAULT 0, PRIMARY KEY (visit), KEY site_t0 (site, t0), KEY sess (sess) ) $c" );
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$t['heat']} (
  id bigint unsigned NOT NULL AUTO_INCREMENT, site varchar(8) NOT NULL, visit char(36) NOT NULL, t bigint NOT NULL, kind tinyint NOT NULL, path varchar(500) NOT NULL DEFAULT '',
  x int NOT NULL DEFAULT 0, y int NOT NULL DEFAULT 0, px int NOT NULL DEFAULT 0, py int NOT NULL DEFAULT 0, pw int NOT NULL DEFAULT 0, ph int NOT NULL DEFAULT 0, vw int NOT NULL DEFAULT 0, vh int NOT NULL DEFAULT 0, pct tinyint unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (id), KEY site_path_t (site, path(120), t) ) $c" );
	if ( ! get_option( 'cbv_own_secret' ) ) update_option( 'cbv_own_secret', wp_generate_password( 48, false, false ), true );
}

/** One site-day from our own tables: { f, ev: [[ms, sess, visit, type, path, query, title, refDomain, refPath, refQuery, name], …], ss: {sess: [browser, os, device, screen, lang, cc, rg, ct]}, rp: {visit: ms} } */
function cbv_own_day( $site, $ymd ) {
	global $wpdb;
	$t = cbv_own_t();
	list( $a, $b ) = cbv_day_ms( $ymd );
	$d = array( 'f' => time(), 'ev' => array(), 'ss' => array(), 'rp' => array() );
	$visits = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT t, sess, visit, type, path, query, title, rd, rp, rq, name FROM {$t['hit']} WHERE site = %s AND t >= %d AND t < %d ORDER BY t ASC, id ASC", $site, $a, $b ), ARRAY_N ) as $r ) {
		$r[0] = (int) $r[0]; $r[3] = (int) $r[3];
		$d['ev'][] = $r;
		$visits[ $r[2] ] = 1;
	}
	foreach ( array_chunk( array_keys( $visits ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT visit, sess, browser, os, device, screen, lang, cc, rg, ct, rp_ms FROM {$t['sess']} WHERE visit IN ($in)", $ch ), ARRAY_A ) as $s ) {
			$d['ss'][ $s['sess'] ] = array( $s['browser'], $s['os'], $s['device'], $s['screen'], $s['lang'], $s['cc'], $s['rg'], $s['ct'] );
			if ( (int) $s['rp_ms'] > 0 ) $d['rp'][ $s['visit'] ] = (int) $s['rp_ms'];
		}
	}
	return $d;
}

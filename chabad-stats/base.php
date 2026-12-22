<?php
/**
 * The few things both the plugin and the light collector (c.php) need: sites, options, the data folder, table names.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/** Your sites: key => [id, name, host]. Changed in wp-admin → Chabad Stats → Sites & Setup. Keys are two or more small letters and never change. */
function cbv_sites_base() { $s = get_option( 'cbv_sites', array() ); return is_array( $s ) ? $s : array(); }
/** "www.Example.org" → "example.org" */
function cbv_bare( $h ) { return preg_replace( '/^www\./', '', strtolower( (string) $h ) ); }

function cbv_opt_defaults() {
	return array(
		'replay' => 1, 'heat' => 1,      // record session replays / heatmap clicks
		'inputs' => 'hide',              // what replays show of forms: hide = nothing typed, show = typed text but never passwords, strict = no text of the page at all
		'block' => '',                   // parts of a page that are never recorded (CSS selector)
		'keep' => 30,                    // days a recording is kept
		'auto' => 1, 'staff' => 1,       // put the tracker on this WordPress site / leave out signed-in staff
		'gpc' => 1,                      // leave out browsers that send "do not track me" (Global Privacy Control)
		'geo' => 1,                      // city + provider lookup on this server
		'editors' => 0,                  // editors may open Chabad Stats too (administrators always can)
		'skip_ips' => array(), 'skip_places' => array(),
		'wipe' => 0,                     // delete everything when the plugin is deleted
	);
}
function cbv_opts() { $o = get_option( 'cbv_opts', array() ); return array_merge( cbv_opt_defaults(), is_array( $o ) ? $o : array() ); }
function cbv_opt( $k ) { return cbv_opts()[ $k ] ?? null; }

/** Private folder for recordings and day files, made by cbv_data_make() (own.php). A wp-config.php line define( 'CBV_DATA', '/path' ); wins. */
if ( ! defined( 'CBV_DATA' ) ) define( 'CBV_DATA', (string) get_option( 'cbv_data_dir', '' ) ?: WP_CONTENT_DIR . '/chabad-stats-none' );

function cbv_own_t() { global $wpdb; return array( 'hit' => $wpdb->prefix . 'cbv_hit', 'sess' => $wpdb->prefix . 'cbv_sess', 'heat' => $wpdb->prefix . 'cbv_heat' ); }
function cbv_uuid( $s ) { $s = is_scalar( $s ) ? strtolower( (string) $s ) : ''; return preg_match( '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $s ) ? $s : ''; }
function cbv_vid( $s ) { $s = is_scalar( $s ) ? (string) $s : ''; return preg_match( '/^[A-Za-z0-9_-]{12,40}$/', $s ) ? $s : ''; }

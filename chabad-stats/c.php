<?php
/**
 * The light door to the collector (see collect.php). It is asked on every page view and every few seconds while a visit is being
 * recorded, so it loads only WordPress's database part (SHORTINIT): no theme, no other plugins. If your host blocks it, the
 * tracker uses /wp-json/cbv/v1/c instead, by itself.
 */
header( 'Access-Control-Allow-Origin: *' );
header( 'Cache-Control: no-store' );
header( 'X-Robots-Tag: noindex' );
header( 'Content-Type: application/json; charset=utf-8' );
if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) { http_response_code( 'OPTIONS' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ? 204 : 405 ); exit; }
define( 'SHORTINIT', true );
$cbv_wp = '';
foreach ( array( __DIR__, dirname( (string) ( $_SERVER['SCRIPT_FILENAME'] ?? '' ) ) ) as $cbv_d )
	for ( $cbv_i = 0; $cbv_i < 7 && '' === $cbv_wp; $cbv_i++, $cbv_d = dirname( $cbv_d ) ) if ( @is_file( $cbv_d . '/wp-load.php' ) ) $cbv_wp = $cbv_d . '/wp-load.php';
if ( '' === $cbv_wp ) { http_response_code( 503 ); exit( '{"ok":0}' ); }
ob_start();
require $cbv_wp;
// under SHORTINIT nobody else has checked whether the plugin is switched on
if ( ! in_array( basename( __DIR__ ) . '/chabad-stats.php', (array) get_option( 'active_plugins', array() ), true )
	&& ! ( is_multisite() && isset( ( (array) get_site_option( 'active_sitewide_plugins', array() ) )[ basename( __DIR__ ) . '/chabad-stats.php' ] ) ) ) { ob_end_clean(); http_response_code( 503 ); exit( '{"ok":0}' ); }
if ( ! defined( 'WP_CONTENT_DIR' ) ) define( 'WP_CONTENT_DIR', dirname( __DIR__, 2 ) );
require __DIR__ . '/base.php';
require __DIR__ . '/net.php';
require __DIR__ . '/collect.php';
list( $cbv_a, $cbv_code ) = cbv_collect( (string) ( $_GET['a'] ?? '' ) );
ob_end_clean();
http_response_code( $cbv_code );
echo json_encode( $cbv_a );

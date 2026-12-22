<?php
/** Runs when the plugin is deleted. Records are kept unless "Delete everything" was ticked in Setup. */
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) exit;
$cbv_o = get_option( 'cbv_opts', array() );
if ( empty( $cbv_o['wipe'] ) ) return;
global $wpdb;
$cbv_d = (string) get_option( 'cbv_data_dir', '' );
if ( $cbv_d && preg_match( '#/chabad-stats-data-[a-z0-9]{16}$#', $cbv_d ) && is_dir( $cbv_d ) ) { // only the folder this plugin made itself
	$cbv_i = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $cbv_d, FilesystemIterator::SKIP_DOTS ), RecursiveIteratorIterator::CHILD_FIRST );
	foreach ( $cbv_i as $cbv_f ) { if ( $cbv_f->isDir() && ! $cbv_f->isLink() ) @rmdir( $cbv_f->getPathname() ); else @unlink( $cbv_f->getPathname() ); }
	@rmdir( $cbv_d );
}
foreach ( array( 'hit', 'sess', 'heat', 'visit', 'click', 'geo', 'link', 'lhit', 'push_q' ) as $cbv_t ) $wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}cbv_$cbv_t" );
$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE 'cbv\\_%' OR option_name LIKE '\\_transient\\_cbv\\_%' OR option_name LIKE '\\_transient\\_timeout\\_cbv\\_%'" );

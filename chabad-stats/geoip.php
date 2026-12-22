<?php
/**
 * Keeps the location files fresh (WP-Cron): DB-IP City Lite (about 125 MB) and DB-IP ASN Lite (about 10 MB), both free, CC BY 4.0,
 * https://db-ip.com. A new file is kept only if it opens and answers. Setup → "Look up city and provider" switches this off.
 * By hand:  wp eval 'var_dump( cbv_geoip_refresh( true ) );'
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_geoip_refresh( $force = false ) {
	if ( ! cbv_opt( 'geo' ) ) return array();
	$out = array();
	foreach ( array( 'asn' => 2000000, 'city' => 20000000 ) as $kind => $min ) {
		$f = cbv_geo_file( $kind );
		if ( ! $force && is_file( $f ) && ( gmdate( 'Y-m', filemtime( $f ) ) === gmdate( 'Y-m' ) || (int) gmdate( 'j' ) < 3 ) ) { $out[ $kind ] = 'current'; continue; }
		@set_time_limit( 600 );
		if ( ! is_dir( dirname( $f ) ) ) wp_mkdir_p( dirname( $f ) );
		$free = function_exists( 'disk_free_space' ) ? @disk_free_space( dirname( $f ) ) : false;
		if ( false !== $free && $free < 400 * 1024 * 1024 ) { $out[ $kind ] = 'not enough disk space'; continue; }
		$gz = "$f.gz"; $new = "$f.new"; $got = false;
		foreach ( array( gmdate( 'Y-m' ), gmdate( 'Y-m', strtotime( 'first day of last month' ) ) ) as $ym ) {
			$r = wp_remote_get( "https://download.db-ip.com/free/dbip-$kind-lite-$ym.mmdb.gz", array( 'timeout' => 300, 'stream' => true, 'filename' => $gz ) );
			if ( ! is_wp_error( $r ) && 200 === wp_remote_retrieve_response_code( $r ) && @filesize( $gz ) >= $min ) { $got = true; break; }
			@unlink( $gz );
		}
		if ( ! $got ) { $out[ $kind ] = 'download failed'; continue; }
		$in = gzopen( $gz, 'rb' ); $o = fopen( $new, 'wb' );
		while ( $in && $o && ! gzeof( $in ) ) fwrite( $o, gzread( $in, 1048576 ) );
		if ( $in ) gzclose( $in );
		if ( $o ) fclose( $o );
		@unlink( $gz );
		$ok = false;
		try {
			cbv_mmdb_load();
			$t = new \MaxMind\Db\Reader( $new ); $g = $t->get( '8.8.8.8' );
			$ok = is_array( $g ) && ( 'asn' === $kind ? ! empty( $g['autonomous_system_number'] ) : ! empty( $g['country']['iso_code'] ) );
			$t->close();
		} catch ( \Throwable $e ) { $ok = false; }
		if ( ! $ok ) { @unlink( $new ); $out[ $kind ] = 'the file was damaged'; continue; }
		rename( $new, $f );
		$out[ $kind ] = 'updated';
	}
	update_option( 'cbv_geoip_state', array( 'at' => time() ) + $out, false );
	return $out;
}
add_action( 'cbv_geoip_weekly', 'cbv_geoip_refresh' );
add_action( 'cbv_geoip_first', 'cbv_geoip_refresh' );
add_action( 'cbv_places_first', 'cbv_geo_import' ); // map positions of cities (geo.php)
add_action( 'init', function () {
	if ( ! cbv_opt( 'geo' ) ) return;
	if ( ! wp_next_scheduled( 'cbv_geoip_weekly' ) ) wp_schedule_event( time() + WEEK_IN_SECONDS, 'weekly', 'cbv_geoip_weekly' );
	// first downloads soon after installing, then once a day until they work
	if ( ( ! is_file( cbv_geo_file( 'city' ) ) || ! is_file( cbv_geo_file( 'asn' ) ) ) && ! get_transient( 'cbv_geoip_try' ) ) { set_transient( 'cbv_geoip_try', 1, DAY_IN_SECONDS ); wp_schedule_single_event( time() + 30, 'cbv_geoip_first' ); }
	if ( ! get_option( 'cbv_geo_ok' ) && ! get_transient( 'cbv_places_try' ) ) { set_transient( 'cbv_places_try', 1, DAY_IN_SECONDS ); wp_schedule_single_event( time() + 90, 'cbv_places_first' ); }
} );

<?php

if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_geo_key( $s ) { return mb_strtolower( remove_accents( trim( (string) $s ) ) ); }

function cbv_geo_import() {
	global $wpdb;
	@set_time_limit( 900 );
	$zip = CBV_DATA . '/cities1000.zip';
	$r   = wp_remote_get( 'https://download.geonames.org/export/dump/cities1000.zip', array( 'timeout' => 120, 'stream' => true, 'filename' => $zip ) );
	if ( is_wp_error( $r ) || 200 !== wp_remote_retrieve_response_code( $r ) ) { @unlink( $zip ); return false; }
	if ( ! class_exists( 'ZipArchive' ) ) return false;
	$z = new ZipArchive();
	if ( true !== $z->open( $zip ) ) return false;
	$fh = $z->getStream( 'cities1000.txt' );
	$t  = cbv_t()['g'];
	$wpdb->query( "TRUNCATE TABLE $t" );
	$buf = array(); $n = 0;
	$flush = function () use ( &$buf, $wpdb, $t ) { // two places with one name: the bigger one wins
		if ( $buf ) $wpdb->query( "INSERT INTO $t (k,lat,lon,pop) VALUES " . implode( ',', $buf ) . ' ON DUPLICATE KEY UPDATE lat = IF(VALUES(pop) > pop, VALUES(lat), lat), lon = IF(VALUES(pop) > pop, VALUES(lon), lon), pop = GREATEST(pop, VALUES(pop))' );
		$buf = array();
	};
	while ( $fh && ( $line = fgets( $fh ) ) !== false ) {
		$f = explode( "\t", $line );
		if ( count( $f ) < 15 ) continue;
		$cc = $f[8];
		$keys = array( $cc );
		foreach ( array_unique( array( cbv_geo_key( $f[1] ), cbv_geo_key( $f[2] ) ) ) as $name ) {
			if ( '' === $name ) continue;
			$keys[] = "$cc|$name";
			if ( 'US' === $cc || 'CA' === $cc ) $keys[] = "$cc|{$f[10]}|$name";
		}
		foreach ( $keys as $k ) $buf[] = $wpdb->prepare( '(%s,%f,%f,%d)', cbv_cut( $k, 150 ), (float) $f[4], (float) $f[5], (int) $f[14] );
		if ( count( $buf ) >= 1500 ) $flush();
		$n++;
	}
	$flush();
	if ( $fh ) fclose( $fh );
	$z->close();
	@unlink( $zip );
	if ( $n < 50000 ) return false;
	update_option( 'cbv_geo_ok', array( 'rows' => $n, 'at' => time() ), false );
	return $n;
}

/** Canadian ISO 3166-2 region codes → GeoNames admin1 codes */
function cbv_ca_admin1( $iso ) {
	static $m = array( 'AB' => '01', 'BC' => '02', 'MB' => '03', 'NB' => '04', 'NL' => '05', 'NS' => '07', 'ON' => '08', 'PE' => '09', 'QC' => '10', 'SK' => '11', 'YT' => '12', 'NT' => '13', 'NU' => '14' );
	return $m[ $iso ] ?? '';
}

/**
 * Positions for a list of places. $places = [ "CC|REGION|City" => true, ... ] (REGION is written like "US-NY").
 * Returns key => [lat, lon] (only for places found).
 */
function cbv_geo_lookup( array $places ) {
	global $wpdb;
	$t    = cbv_t()['g'];
	$want = array(); // place => candidate keys
	$all  = array();
	foreach ( array_keys( $places ) as $p ) {
		list( $cc, $rg, $city ) = array_pad( explode( '|', $p, 3 ), 3, '' );
		$c = array();
		$sub = $rg ? preg_replace( '/^[A-Z]{2}-/', '', $rg ) : '';
		if ( $city ) {
			if ( 'US' === $cc && $sub ) $c[] = "US|$sub|" . cbv_geo_key( $city );
			if ( 'CA' === $cc && $sub && cbv_ca_admin1( $sub ) ) $c[] = 'CA|' . cbv_ca_admin1( $sub ) . '|' . cbv_geo_key( $city );
			$c[] = "$cc|" . cbv_geo_key( $city );
		}
		if ( $cc ) $c[] = $cc;
		$want[ $p ] = $c;
		foreach ( $c as $k ) $all[ $k ] = 1;
	}
	$found = array();
	foreach ( array_chunk( array_keys( $all ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT k, lat, lon FROM $t WHERE k IN ($in)", $ch ), ARRAY_A ) as $r ) $found[ $r['k'] ] = array( round( (float) $r['lat'], 3 ), round( (float) $r['lon'], 3 ) );
	}
	$out = array();
	foreach ( $want as $p => $c ) foreach ( $c as $k ) if ( isset( $found[ $k ] ) ) { $out[ $p ] = $found[ $k ]; break; }
	return $out;
}

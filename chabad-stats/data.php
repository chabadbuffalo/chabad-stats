<?php

if ( ! defined( 'ABSPATH' ) ) exit;

/* ---------- labels ---------- */
function cbv_labels() {
	$l = get_option( 'cbv_labels' );
	return is_array( $l ) ? $l + array( 'seq' => 0, 'l' => array() ) : array( 'seq' => 0, 'l' => array() );
}
function cbv_labels_save( $l ) { update_option( 'cbv_labels', $l, false ); }
/** key => label id */
function cbv_label_index() {
	$idx = array();
	foreach ( cbv_labels()['l'] as $id => $x ) foreach ( (array) ( $x['k'] ?? array() ) as $k ) $idx[ $k ] = $id;
	return $idx;
}
/** IP + device model + browser family (no version, so browser updates keep the match) */
function cbv_ipsig( $ip, $model, $browser ) { return $ip ? 'i:' . $ip . '|' . $model . '|' . trim( preg_replace( '/\s[\d.]+$/', '', (string) $browser ) ) : ''; }
/** Label keys of a visit, most stable first. */
function cbv_visit_keys( $v ) {
	$k = array();
	if ( ! empty( $v['x']['vid'] ) ) $k[] = 'v:' . $v['x']['vid'];
	if ( ! empty( $v['x']['ip'] ) ) $k[] = cbv_ipsig( $v['x']['ip'], $v['x']['md'], $v['x']['br'] );
	$k[] = 's:' . $v['sid'];
	return $k;
}

/* ---------- extras from our own table ---------- */
function cbv_extras( array $visit_ids, array $sids ) {
	global $wpdb;
	$t   = cbv_t()['v'];
	$byv = array();
	$bys = array();
	$cols = 'site, sess, visit, vid, ip, asn, isp, browser, os, model, created';
	foreach ( array_chunk( array_values( array_unique( $visit_ids ) ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT $cols FROM $t WHERE visit IN ($in)", $ch ), ARRAY_A ) as $r ) $byv[ $r['visit'] ] = $r;
	}
	foreach ( array_chunk( array_values( array_unique( $sids ) ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT $cols FROM $t WHERE sess IN ($in) ORDER BY updated ASC", $ch ), ARRAY_A ) as $r ) $bys[ $r['sess'] ] = $r; // newest wins
	}
	return array( $byv, $bys );
}
function cbv_x( $r ) {
	return $r ? array( 'vid' => $r['vid'], 'ip' => $r['ip'], 'isp' => $r['isp'], 'asn' => (int) $r['asn'], 'br' => $r['browser'], 'osv' => $r['os'], 'md' => $r['model'] ) : null;
}

/**
 * All visits on the given sites between two moments (ms). Newest first.
 */
function cbv_visits( array $sites, $from_ms, $to_ms ) {
	$all   = cbv_sites();
	$days  = cbv_days_between( wp_date( 'Y-m-d', (int) ( $from_ms / 1000 ), cbv_tz() ), wp_date( 'Y-m-d', (int) ( ( $to_ms - 1 ) / 1000 ), cbv_tz() ) );
	$pairs = array();
	foreach ( $sites as $s ) foreach ( $days as $d ) $pairs[] = array( $s, $d );
	$data  = cbv_days( $pairs );

	$visits = array();
	foreach ( $pairs as $pr ) {
		list( $site, $d ) = $pr;
		$day  = $data[ "$site|$d" ] ?? null;
		if ( ! $day ) continue;
		$own  = preg_replace( '/^www\./', '', $all[ $site ]['host'] );
		foreach ( $day['ev'] as $e ) {
			if ( $e[0] < $from_ms || $e[0] >= $to_ms ) continue;
			$vk = $e[2];
			if ( ! isset( $visits[ $vk ] ) ) {
				$ss = $day['ss'][ $e[1] ] ?? array( '', '', '', '', '', '', '', '' );
				$visits[ $vk ] = array( 'id' => $vk, 's' => $site, 'sid' => $e[1], 't0' => $e[0], 't1' => $e[0], 'n' => 0, 'p' => array(), 'e' => array(), 'r' => null,
					'b' => $ss[0], 'os' => $ss[1], 'dv' => $ss[2], 'sc' => $ss[3], 'lg' => $ss[4], 'cc' => $ss[5], 'rg' => $ss[6], 'ct' => $ss[7], 'rp' => 0 );
			}
			$v = &$visits[ $vk ];
			if ( '' === $v['b'] && isset( $day['ss'][ $e[1] ] ) ) {
				$ss = $day['ss'][ $e[1] ];
				list( $v['b'], $v['os'], $v['dv'], $v['sc'], $v['lg'], $v['cc'], $v['rg'], $v['ct'] ) = $ss;
			}
			$v['t0'] = min( $v['t0'], $e[0] );
			$v['t1'] = max( $v['t1'], $e[0] );
			if ( 1 === $e[3] ) {
				$v['n']++;
				$v['p'][] = array( $e[0], $e[4], $e[5], $e[6] );
				$rd = preg_replace( '/^www\./', '', strtolower( $e[7] ) );
				if ( null === $v['r'] && '' !== $rd && $rd !== $own ) $v['r'] = array( $e[7], $e[8], $e[9] );
			} else {
				$v['e'][] = array( $e[0], $e[10], $e[4] );
			}
			if ( isset( $day['rp'][ $vk ] ) ) $v['rp'] = max( $v['rp'], $day['rp'][ $vk ] );
			unset( $v );
		}
	}

	$visits = array_filter( $visits, function ( $v ) { return $v['n'] > 0 || $v['e']; } );

	// extras, totals, labels
	$vids = array_keys( $visits );
	$sids = array();
	foreach ( $visits as $v ) $sids[] = $v['sid'];
	list( $byv, $bys ) = cbv_extras( $vids, $sids );

	$s30 = array();
	foreach ( $sites as $s ) $s30[ $s ] = cbv_sess30( $s );

	// visitor id → all session ids of that visitor (stitches sessions across months / IP changes)
	global $wpdb;
	$t        = cbv_t()['v'];
	$vidlist  = array();
	foreach ( $visits as $k => $v ) {
		$r = $byv[ $k ] ?? ( $bys[ $v['sid'] ] ?? null );
		if ( $r && $r['vid'] ) $vidlist[ $r['vid'] ] = 1;
	}
	$vidsess = array();
	$vidfirst = array();
	foreach ( array_chunk( array_keys( $vidlist ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT vid, sess, MIN(created) c FROM $t WHERE vid IN ($in) GROUP BY vid, sess", $ch ), ARRAY_A ) as $r ) {
			$vidsess[ $r['vid'] ][] = $r['sess'];
			$c = strtotime( $r['c'] . ' UTC' );
			$vidfirst[ $r['vid'] ] = isset( $vidfirst[ $r['vid'] ] ) ? min( $vidfirst[ $r['vid'] ], $c ) : $c;
		}
	}

	$lidx = cbv_label_index();
	foreach ( $visits as $k => &$v ) {
		$r      = $byv[ $k ] ?? ( $bys[ $v['sid'] ] ?? null );
		$v['x'] = cbv_x( $r );
		$vid    = $v['x']['vid'] ?? '';
		$sess   = array_unique( array_merge( array( $v['sid'] ), $vid ? ( $vidsess[ $vid ] ?? array() ) : array() ) );
		$tv = 0; $tp = 0; $first = PHP_INT_MAX;
		foreach ( $sess as $sid ) {
			if ( isset( $s30[ $v['s'] ][ $sid ] ) ) { $x = $s30[ $v['s'] ][ $sid ]; $tv += $x[0]; $tp += $x[1]; $first = min( $first, $x[2] ); }
		}
		if ( $vid && isset( $vidfirst[ $vid ] ) ) $first = min( $first, $vidfirst[ $vid ] );
		$v['tv'] = max( $tv, 1 );
		$v['tp'] = max( $tp, $v['n'] );
		$v['nw'] = $first >= (int) ( $v['t0'] / 1000 ) - 5 ? 1 : 0;
		$v['lb'] = '';
		foreach ( cbv_visit_keys( $v ) as $key ) if ( isset( $lidx[ $key ] ) ) { $v['lb'] = $lidx[ $key ]; break; }
	}
	unset( $v );

	// One journey: a visit that arrived from another of our sites, from the same IP and device, within 30 minutes of that visit's last
	// activity, gets 'from' = that visit's id; the app joins them when All sites is shown.
	if ( count( $sites ) > 1 ) {
		$hostsite = array();
		foreach ( $all as $k => $s ) $hostsite[ preg_replace( '/^www\./', '', $s['host'] ) ] = $k;
		$byip = array();
		foreach ( $visits as $k => $v ) if ( ! empty( $v['x']['ip'] ) ) $byip[ $v['s'] . '|' . $v['x']['ip'] ][] = $k;
		$fam  = function ( $x ) { return ( $x['md'] ?? '' ) . '|' . trim( preg_replace( '/\s[\d.]+$/', '', (string) ( $x['br'] ?? '' ) ) ); };
		foreach ( $visits as $k => &$v ) {
			if ( ! $v['r'] || empty( $v['x']['ip'] ) ) continue;
			$from = $hostsite[ preg_replace( '/^www\./', '', strtolower( (string) $v['r'][0] ) ) ] ?? '';
			if ( ! $from || $from === $v['s'] ) continue;
			$best = ''; $bt = -1;
			foreach ( $byip[ $from . '|' . $v['x']['ip'] ] ?? array() as $uk ) {
				$u = $visits[ $uk ];
				if ( $uk !== $k && $u['t0'] <= $v['t0'] && $v['t0'] - $u['t1'] <= 30 * 60 * 1000 && $u['t1'] > $bt && $fam( $u['x'] ) === $fam( $v['x'] ) ) { $best = $uk; $bt = $u['t1']; }
			}
			if ( $best ) $v['from'] = $best;
		}
		unset( $v );
	}
	uasort( $visits, function ( $a, $b ) { return $b['t1'] <=> $a['t1']; } );
	return array_values( $visits );
}

/** Outbound / download clicks recorded by t.js between two moments (ms). */
function cbv_clicks( array $sites, $from_ms, $to_ms ) {
	global $wpdb;
	$t  = cbv_t()['c'];
	$in = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
	$rows = $wpdb->get_results( $wpdb->prepare(
		"SELECT site, sess, visit, vid, type, url, page, created FROM $t WHERE site IN ($in) AND created >= %s AND created < %s ORDER BY id DESC LIMIT 20000",
		array_merge( $sites, array( gmdate( 'Y-m-d H:i:s', (int) ( $from_ms / 1000 ) ), gmdate( 'Y-m-d H:i:s', (int) ( $to_ms / 1000 ) ) ) )
	), ARRAY_A );
	$out = array();
	foreach ( $rows as $r ) $out[] = array( 't' => strtotime( $r['created'] . ' UTC' ) * 1000, 's' => $r['site'], 'sid' => $r['sess'], 'v' => $r['visit'], 'vid' => $r['vid'], 'ty' => $r['type'], 'u' => $r['url'], 'pg' => $r['page'] );
	return $out;
}

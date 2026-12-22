<?php
/**
 * Who is asking, and where are they? Used by the plugin and by the light collector (c.php), so nothing here may need more
 * than PHP and get_option().
 *  - cbv_ip_real(): the visitor's own address, also behind Cloudflare or a proxy on the same server.
 *  - cbv_where(): country, region and city. From Cloudflare's visitor-location headers when they are there, otherwise from
 *    a city database on your own server (DB-IP City Lite, see geoip.php).
 *  - cbv_asn_lookup(): the visitor's internet provider, from DB-IP ASN Lite on your own server.
 * Nothing about a visitor is sent to an outside service.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_ip_in( $ip, $cidr ) {
	list( $net, $bits ) = explode( '/', $cidr );
	$a = @inet_pton( $ip ); $b = @inet_pton( $net );
	if ( false === $a || false === $b || strlen( $a ) !== strlen( $b ) ) return false;
	$bits = (int) $bits; $n = intdiv( $bits, 8 ); $r = $bits % 8;
	if ( $n && substr( $a, 0, $n ) !== substr( $b, 0, $n ) ) return false;
	return ! $r || ( ord( $a[ $n ] ) >> ( 8 - $r ) ) === ( ord( $b[ $n ] ) >> ( 8 - $r ) );
}
/** Cloudflare's own addresses (cloudflare.com/ips). Only a request that comes from one of them may tell us the visitor's address in a header. */
function cbv_ip_cloudflare( $ip ) {
	foreach ( array( '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
		'162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22', '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32' ) as $c ) if ( cbv_ip_in( $ip, $c ) ) return true;
	return false;
}
function cbv_ip_public( $ip ) { return (bool) filter_var( $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ); }
function cbv_ip_real() {
	static $ip = null;
	if ( null !== $ip ) return $ip;
	$ra = (string) ( $_SERVER['REMOTE_ADDR'] ?? '' );
	if ( ! filter_var( $ra, FILTER_VALIDATE_IP ) ) $ra = '';
	$local = '' === $ra || ! cbv_ip_public( $ra ); // a proxy on this server or in the host's own network
	$cf = trim( (string) ( $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '' ) );
	if ( $cf && filter_var( $cf, FILTER_VALIDATE_IP ) && ( $local || cbv_ip_cloudflare( $ra ) ) ) return $ip = $cf;
	if ( $local ) {
		foreach ( array_reverse( explode( ',', (string) ( $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '' ) ) ) as $x ) { // the last one was added by our own proxy
			$x = trim( $x );
			if ( cbv_ip_public( $x ) ) return $ip = $x;
		}
		$x = trim( (string) ( $_SERVER['HTTP_X_REAL_IP'] ?? '' ) );
		if ( cbv_ip_public( $x ) ) return $ip = $x;
	}
	return $ip = $ra;
}

/* ---------- databases on our own server ---------- */
function cbv_geo_file( $kind ) { return CBV_DATA . '/geo/' . ( 'asn' === $kind ? 'asn' : 'city' ) . '.mmdb'; }
function cbv_mmdb( $kind ) {
	static $r = array();
	if ( isset( $r[ $kind ] ) ) return $r[ $kind ];
	$r[ $kind ] = false;
	$f = cbv_geo_file( $kind );
	if ( ! is_file( $f ) ) return false;
	try { cbv_mmdb_load(); $r[ $kind ] = new \MaxMind\Db\Reader( $f ); } catch ( \Throwable $e ) { $r[ $kind ] = false; }
	return $r[ $kind ];
}
function cbv_mmdb_load() {
	if ( ! class_exists( 'MaxMind\\Db\\Reader' ) ) foreach ( array( 'Reader/Decoder', 'Reader/InvalidDatabaseException', 'Reader/Metadata', 'Reader/Util', 'Reader' ) as $f ) require_once __DIR__ . '/lib/MaxMind/Db/' . $f . '.php';
}

/** The city database gives a region's name; the app uses its short code ("US-NY", "CA-ON"). */
function cbv_region_code( $cc, $name ) {
	static $m = array(
		'US' => array( 'alabama' => 'AL', 'alaska' => 'AK', 'arizona' => 'AZ', 'arkansas' => 'AR', 'california' => 'CA', 'colorado' => 'CO', 'connecticut' => 'CT', 'delaware' => 'DE', 'district of columbia' => 'DC', 'washington, d.c.' => 'DC', 'washington d.c.' => 'DC', 'florida' => 'FL', 'georgia' => 'GA', 'hawaii' => 'HI', 'idaho' => 'ID', 'illinois' => 'IL', 'indiana' => 'IN', 'iowa' => 'IA', 'kansas' => 'KS', 'kentucky' => 'KY', 'louisiana' => 'LA', 'maine' => 'ME', 'maryland' => 'MD', 'massachusetts' => 'MA', 'michigan' => 'MI', 'minnesota' => 'MN', 'mississippi' => 'MS', 'missouri' => 'MO', 'montana' => 'MT', 'nebraska' => 'NE', 'nevada' => 'NV', 'new hampshire' => 'NH', 'new jersey' => 'NJ', 'new mexico' => 'NM', 'new york' => 'NY', 'north carolina' => 'NC', 'north dakota' => 'ND', 'ohio' => 'OH', 'oklahoma' => 'OK', 'oregon' => 'OR', 'pennsylvania' => 'PA', 'rhode island' => 'RI', 'south carolina' => 'SC', 'south dakota' => 'SD', 'tennessee' => 'TN', 'texas' => 'TX', 'utah' => 'UT', 'vermont' => 'VT', 'virginia' => 'VA', 'washington' => 'WA', 'west virginia' => 'WV', 'wisconsin' => 'WI', 'wyoming' => 'WY', 'puerto rico' => 'PR' ),
		'CA' => array( 'alberta' => 'AB', 'british columbia' => 'BC', 'manitoba' => 'MB', 'new brunswick' => 'NB', 'newfoundland and labrador' => 'NL', 'nova scotia' => 'NS', 'ontario' => 'ON', 'prince edward island' => 'PE', 'quebec' => 'QC', 'québec' => 'QC', 'saskatchewan' => 'SK', 'yukon' => 'YT', 'northwest territories' => 'NT', 'nunavut' => 'NU' ),
	);
	$c = $m[ $cc ][ strtolower( trim( (string) $name ) ) ] ?? '';
	return $c ? "$cc-$c" : '';
}
function cbv_hdr( $k ) {
	$v = (string) ( $_SERVER[ $k ] ?? '' );
	if ( '' !== $v && ! preg_match( '//u', $v ) ) $v = function_exists( 'mb_convert_encoding' ) ? mb_convert_encoding( $v, 'UTF-8', 'ISO-8859-1' ) : preg_replace( '/[^\x20-\x7e]/', '', $v );
	return trim( preg_replace( '/[\x00-\x1f<>]/', '', $v ) );
}
/** [country code, region code, city] */
function cbv_where( $ip = null ) {
	static $mem = array();
	if ( null === $ip ) $ip = cbv_ip_real();
	if ( isset( $mem[ $ip ] ) ) return $mem[ $ip ];
	$cc = strtoupper( substr( preg_replace( '/[^A-Za-z]/', '', cbv_hdr( 'HTTP_CF_IPCOUNTRY' ) ), 0, 2 ) );
	if ( 'XX' === $cc || 'T1' === $cc ) $cc = '';
	$rc = preg_replace( '/[^A-Za-z0-9]/', '', cbv_hdr( 'HTTP_CF_REGION_CODE' ) );
	$rg = $cc && $rc ? substr( "$cc-$rc", 0, 10 ) : '';
	$ct = cbv_cut( cbv_hdr( 'HTTP_CF_IPCITY' ), 80 );
	if ( '' === $ct && $ip && ( $db = cbv_mmdb( 'city' ) ) ) {
		try { $x = $db->get( $ip ); } catch ( \Throwable $e ) { $x = null; }
		if ( is_array( $x ) ) {
			$c2 = (string) ( $x['country']['iso_code'] ?? '' );
			if ( '' === $cc ) $cc = $c2;
			if ( $cc === $c2 ) {
				$ct = cbv_cut( trim( preg_replace( '/\s*\([^)]*\)$/', '', (string) ( $x['city']['names']['en'] ?? '' ) ) ), 80 );
				if ( '' === $rg ) $rg = cbv_region_code( $cc, (string) ( $x['subdivisions'][0]['names']['en'] ?? '' ) );
			}
		}
	}
	return $mem[ $ip ] = array( $cc, $rg, $ct );
}
function cbv_cut( $s, $n ) { return function_exists( 'mb_substr' ) ? mb_substr( (string) $s, 0, $n, 'UTF-8' ) : substr( (string) $s, 0, $n ); }

/** Friendly names for well-known providers (the database gives the registry name). */
function cbv_isp_name( $asn, $raw ) {
	static $map = array( 20115 => 'Spectrum', 11351 => 'Spectrum', 12271 => 'Spectrum', 10796 => 'Spectrum', 11426 => 'Spectrum', 33363 => 'Spectrum', 7843 => 'Spectrum', 20001 => 'Spectrum',
		7922 => 'Comcast Xfinity', 701 => 'Verizon Fios', 6167 => 'Verizon Wireless', 22394 => 'Verizon Wireless', 7018 => 'AT&T', 20057 => 'AT&T Mobility',
		21928 => 'T-Mobile', 46690 => 'T-Mobile', 22773 => 'Cox', 5650 => 'Frontier', 209 => 'CenturyLink / Lumen', 30036 => 'Mediacom', 6128 => 'Optimum',
		812 => 'Rogers', 577 => 'Bell Canada', 852 => 'Telus', 6327 => 'Shaw', 14593 => 'Starlink (SpaceX)', 36183 => 'iCloud Private Relay (Akamai)',
		13335 => 'Cloudflare', 15169 => 'Google', 16509 => 'Amazon AWS', 14618 => 'Amazon AWS', 8075 => 'Microsoft', 32934 => 'Facebook', 714 => 'Apple', 6185 => 'Apple',
		8151 => 'Telmex', 1680 => 'Cellcom Israel', 8551 => 'Bezeq International', 12400 => 'Partner Israel', 9116 => 'Golden Lines (Partner)', 12849 => 'Hot Mobile',
		40021 => 'Contabo', 14061 => 'DigitalOcean', 63949 => 'Akamai Linode', 24940 => 'Hetzner', 16276 => 'OVH', 396982 => 'Google Cloud', 54113 => 'Fastly', 31898 => 'Oracle Cloud' );
	if ( isset( $map[ $asn ] ) ) return $map[ $asn ];
	return cbv_cut( preg_replace( '/,?\s+(Inc|LLC|Ltd|L\.L\.C|Corp|Corporation|Co|GmbH|B\.V|S\.A|Limited)\.?$/i', '', trim( (string) $raw ) ), 120 );
}
/** [provider number, provider name, country] or [0,'',''] */
function cbv_asn_lookup( $ip ) {
	$db = $ip ? cbv_mmdb( 'asn' ) : false;
	if ( ! $db ) return array( 0, '', '' );
	try { $x = $db->get( $ip ); } catch ( \Throwable $e ) { return array( 0, '', '' ); }
	if ( ! is_array( $x ) || empty( $x['autonomous_system_number'] ) ) return array( 0, '', '' );
	$n = (int) $x['autonomous_system_number'];
	return array( $n, cbv_isp_name( $n, (string) ( $x['autonomous_system_organization'] ?? '' ) ), cbv_where( $ip )[0] );
}

<?php
/**
 * Bots: the tracker does not count crawlers, so WordPress counts them itself when they ask for a page (this WordPress site only).
 * Daily totals: <data folder>/bots/<site>/<Y-m-d>.json.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_bot_list() {
	return array(
		'Googlebot' => 'Googlebot', 'Google-InspectionTool' => 'Google Inspection Tool', 'GoogleOther' => 'GoogleOther', 'AdsBot-Google' => 'Google AdsBot', 'Mediapartners-Google' => 'Google AdSense',
		'Storebot-Google' => 'Google StoreBot', 'Google-Read-Aloud' => 'Google Read Aloud', 'FeedFetcher-Google' => 'Google Feedfetcher', 'Google-Safety' => 'Google Safety',
		'bingbot' => 'Bingbot', 'BingPreview' => 'Bing Preview', 'adidxbot' => 'Bing Ads',
		'GPTBot' => 'GPTBot (OpenAI)', 'ChatGPT-User' => 'ChatGPT-User', 'OAI-SearchBot' => 'OAI-SearchBot (ChatGPT search)',
		'ClaudeBot' => 'ClaudeBot', 'Claude-User' => 'Claude-User', 'Claude-SearchBot' => 'Claude-SearchBot', 'anthropic-ai' => 'Anthropic',
		'PerplexityBot' => 'PerplexityBot', 'Perplexity-User' => 'Perplexity-User', 'Applebot' => 'Applebot', 'Amazonbot' => 'Amazonbot', 'Bytespider' => 'Bytespider (TikTok)',
		'meta-externalagent' => 'Meta AI crawler', 'meta-webindexer' => 'Meta web indexer', 'Bravebot' => 'Brave Search', 'ExaSearchBot' => 'Exa search', 'meta-externalfetcher' => 'Meta fetcher', 'facebookexternalhit' => 'Facebook preview', 'facebookcatalog' => 'Facebook catalog',
		'AhrefsBot' => 'AhrefsBot', 'AhrefsSiteAudit' => 'Ahrefs Site Audit', 'SemrushBot' => 'SemrushBot', 'SiteAuditBot' => 'Semrush Site Audit', 'MJ12bot' => 'Majestic', 'DotBot' => 'Moz DotBot', 'rogerbot' => 'Moz',
		'DataForSeoBot' => 'DataForSEO', 'Barkrowler' => 'Babbar', 'serpstatbot' => 'Serpstat', 'BLEXBot' => 'BLEXBot',
		'YandexBot' => 'YandexBot', 'YandexImages' => 'Yandex Images', 'Baiduspider' => 'Baidu', 'DuckDuckBot' => 'DuckDuckBot', 'DuckAssistBot' => 'DuckAssist', 'PetalBot' => 'PetalBot (Huawei)', 'SeznamBot' => 'Seznam', 'Sogou' => 'Sogou', 'YisouSpider' => 'Yisou',
		'CCBot' => 'Common Crawl', 'Timpibot' => 'Timpi', 'ImagesiftBot' => 'ImageSift', 'Diffbot' => 'Diffbot', 'cohere-ai' => 'Cohere', 'MistralAI' => 'Mistral', 'YouBot' => 'You.com',
		'Twitterbot' => 'Twitter/X preview', 'LinkedInBot' => 'LinkedIn preview', 'Slackbot' => 'Slack preview', 'Discordbot' => 'Discord preview', 'WhatsApp' => 'WhatsApp preview', 'TelegramBot' => 'Telegram preview', 'Pinterestbot' => 'Pinterest', 'redditbot' => 'Reddit preview', 'Iframely' => 'Iframely', 'Embedly' => 'Embedly',
		'archive.org_bot' => 'Internet Archive', 'ia_archiver' => 'Internet Archive', 'UptimeRobot' => 'UptimeRobot', 'Pingdom' => 'Pingdom', 'Jetpack' => 'Jetpack', 'WordPress/' => 'WordPress',
		'Wordfence' => 'Wordfence', 'Lighthouse' => 'Lighthouse / PageSpeed', 'Chrome-Lighthouse' => 'Lighthouse / PageSpeed', 'HeadlessChrome' => 'Headless Chrome', 'python-requests' => 'Python script', 'python-httpx' => 'Python script', 'aiohttp' => 'Python script',
		'curl/' => 'curl', 'Wget' => 'Wget', 'Go-http-client' => 'Go script', 'okhttp' => 'Java/Android script', 'Java/' => 'Java script', 'node-fetch' => 'Node script', 'axios' => 'Node script', 'Scrapy' => 'Scrapy',
	);
}
function cbv_bot_name( $ua ) {
	static $re = null, $names = null;
	if ( null === $re ) {
		$names = cbv_bot_list();
		$re    = '/' . implode( '|', array_map( function ( $k ) { return preg_quote( $k, '/' ); }, array_keys( $names ) ) ) . '/i';
	}
	if ( '' === $ua || '-' === $ua ) return 'No user agent';
	if ( preg_match( $re, $ua, $m ) ) {
		foreach ( $names as $k => $n ) if ( 0 === strcasecmp( $k, $m[0] ) ) return $n;
		return $m[0];
	}
	if ( preg_match( '/bot\b|crawler|spider|crawl|fetcher|scanner|monitor|preview|validator/i', $ua ) ) {
		if ( preg_match( '/compatible;\s*([A-Za-z][\w.-]{2,40})/', $ua, $m ) ) return $m[1];
		return preg_match( '/([A-Za-z][\w.-]*(?:bot|crawler|spider|fetcher|scanner|indexer))/i', $ua, $m ) && strlen( $m[1] ) > 7 ? $m[1] : 'Other bot';
	}
	return '';
}

/** Count a page asked for by a bot. Pages answered by a cache (a caching plugin, Cloudflare) never reach WordPress and are not counted. */
add_action( 'template_redirect', function () {
	$site = cbv_site_of_origin( home_url() );
	if ( '' === $site || 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) || is_user_logged_in() ) return;
	$bot = cbv_bot_name( substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 ) );
	if ( '' === $bot ) return;
	$dir = CBV_DATA . "/bots/$site";
	if ( ! is_dir( $dir ) && ! wp_mkdir_p( $dir ) ) return;
	$h = @fopen( "$dir/" . cbv_today() . '.json', 'c+' );
	if ( ! $h || ! flock( $h, LOCK_EX ) ) return;
	$d = json_decode( (string) stream_get_contents( $h ), true );
	if ( ! is_array( $d ) ) $d = array( 'bots' => array() );
	$p = substr( (string) parse_url( $_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH ), 0, 300 );
	$b = $d['bots'][ $bot ] ?? array( 'h' => 0, 'p' => array() );
	$b['h']++;
	if ( isset( $b['p'][ $p ] ) || count( $b['p'] ) < 200 ) $b['p'][ $p ] = ( $b['p'][ $p ] ?? 0 ) + 1;
	$d['bots'][ $bot ] = $b;
	rewind( $h ); ftruncate( $h, 0 ); fwrite( $h, (string) wp_json_encode( $d, JSON_INVALID_UTF8_SUBSTITUTE ) );
	flock( $h, LOCK_UN ); fclose( $h );
} );

/** Bot report for sites + days. */
function cbv_bots_report( array $sites, $from, $to ) {
	$by = array(); $bysite = array(); $byday = array(); $pages = array(); $total = 0;
	foreach ( $sites as $site ) foreach ( cbv_days_between( $from, $to ) as $d ) {
		$f = CBV_DATA . "/bots/$site/$d.json";
		if ( ! is_readable( $f ) ) continue;
		$j = json_decode( (string) file_get_contents( $f ), true );
		if ( ! $j ) continue;
		foreach ( $j['bots'] as $name => $b ) {
			$by[ $name ] = ( $by[ $name ] ?? 0 ) + $b['h'];
			$bysite[ $site ] = ( $bysite[ $site ] ?? 0 ) + $b['h'];
			$byday[ $d ] = ( $byday[ $d ] ?? 0 ) + $b['h'];
			$total += $b['h'];
			foreach ( $b['p'] as $p => $n ) { $k = $site . ' ' . $p; $pages[ $k ] = ( $pages[ $k ] ?? 0 ) + $n; }
		}
	}
	arsort( $by ); arsort( $pages ); ksort( $byday );
	return array( 'total' => $total, 'bots' => $by, 'sites' => $bysite, 'days' => $byday, 'pages' => array_slice( $pages, 0, 200, true ) );
}

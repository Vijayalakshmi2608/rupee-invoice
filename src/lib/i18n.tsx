import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

/**
 * English and Tamil. Every static string on screen goes through t(); the chosen
 * language is remembered on this device and sets <html lang>.
 */

export const en = {
  'brand.name': 'Rupee Invoice',
  'brand.tagline': 'Bill in rupees. Get paid on Solana.',
  'nav.dashboard': 'Dashboard',
  'nav.newBill': 'New bill',
  'nav.tokenCheck': 'Token check',
  'nav.settings': 'Settings',
  'a11y.skip': 'Skip to content',
  'a11y.mainNav': 'Main',
  'a11y.home': '{name} home',
  'lang.label': 'Language',
  'lang.en': 'English',
  'lang.ta': 'தமிழ்',

  'status.unpaid': 'Unpaid',
  'status.paid': 'Paid',
  'status.overdue': 'Overdue',
  'status.exception': 'Exception',
  'safety.testNetwork': 'Test network, no real money',
  'safety.notAdvice': 'Not financial advice',
  'safety.devnetOnly': 'Devnet only. No real money moves through this app.',
  'attribution.dataBy': 'Data provided by Coingecko',
  'common.dismiss': 'Dismiss',
  'common.retry': 'Retry',
  'common.tryAgain': 'Try again',
  'common.print': 'Print receipt',
  'common.billOne': 'bill',
  'common.billMany': 'bills',
  'common.optional': 'Optional',
  'footer.builtFor': 'Built for the CoinGecko × Superteam Long Tail hackathon.',
  'footer.solanaPayDocs': 'Solana Pay docs',

  'wallet.looking': 'Looking for a Solana wallet…',
  'wallet.disconnect': 'Disconnect',
  'wallet.noWalletTitle': 'No Solana wallet detected in this browser',
  'wallet.noWalletBody':
    'Install Phantom or Solflare to pay from a wallet, or scan the Solana Pay QR with a wallet on your phone.',
  'wallet.connect': 'Connect {name}',
  'wallet.refused': 'The wallet refused the connection.',

  'walletErr.empty': 'Enter the devnet wallet address that should receive the money.',
  'walletErr.seed_phrase':
    'That looks like a seed phrase. Never paste one anywhere — this app only needs your public wallet address.',
  'walletErr.private_key':
    'That looks like a private key. Never share it. Paste only the public address, which is safe to share.',
  'walletErr.base58_charset':
    'A Solana address uses base58 characters only (no 0, O, I or l). Check the address and paste it again.',
  'walletErr.not_32_bytes':
    'A Solana address is 32 bytes of base58 data. This one is the wrong length — copy it from your wallet app.',

  'billing.invoice': 'Invoice',
  'billing.sampleBill': 'Sample bill',
  'billing.due': 'Due {date}',
  'billing.billedTo': 'Billed to',
  'billing.lineItem': 'Line item',
  'billing.totalDue': 'Total due',
  'billing.paidOnDevnet': 'Paid on Solana devnet',
  'billing.devnetInvoice': 'Solana devnet invoice',
  'billing.illustrationOnly': 'Illustration only',

  'landing.badge': 'CoinGecko × Superteam Long Tail · Consumer Apps',
  'landing.titleA': 'Bill in rupees.',
  'landing.titleB': 'Get paid on Solana.',
  'landing.intro':
    'A single-page bill for student freelancers in India, and one link for the client to pay in SOL or devnet USDC. The rupee amount is quoted at a live rate, and the receipt shows exactly what the chain recorded.',
  'landing.createBill': 'Create a bill',
  'landing.judgeDemo': 'Try the judge demo, no wallet needed',
  'landing.noSignup': 'No sign-up. Bills stay on your device.',
  'landing.sampleNote': 'A sample bill included with the judge demo.',
  'landing.stepsTitle': 'Three steps, one thread of truth',
  'landing.step1Title': 'Write the bill in rupees',
  'landing.step1Body':
    'Client name, a few line items, a due date and the devnet wallet that should receive the money. Under a minute, no account.',
  'landing.step2Title': 'Send one link',
  'landing.step2Body':
    'Your client opens it, picks SOL or devnet USDC, and sees a live INR amount that is good for two minutes.',
  'landing.step3Title': 'The chain decides',
  'landing.step3Body':
    'Our server reads the transaction for that bill’s reference. Only a verified transfer becomes Paid — everything else is an exception.',
  'landing.checksTitle': 'What makes a payment count',
  'landing.checksBody':
    'The browser never decides that a bill is paid. Amounts, rates and token data come from the server, and the payment comes from the chain.',
  'landing.devnetTitle': 'Runs on Solana devnet',
  'landing.devnetBody':
    'Test USDC and devnet SOL only. Nothing here moves real money, and nothing here is financial advice.',
  'landing.check1Title': 'Signed links',
  'landing.check1Body':
    'Every bill is signed server-side, so a tampered link is rejected before any amount is shown.',
  'landing.check2Title': 'Recipient, token and amount',
  'landing.check2Body':
    'A payment must match the bill’s wallet, its mint and its quoted token amount. Underpaid or wrong-token transfers are exceptions.',
  'landing.check3Title': 'Liquidity rule for tokens',
  'landing.check3Body':
    'Token Check accepts a mainnet mint only if CoinGecko shows a real price and the top pool holds at least $50,000.',
  'landing.ctaTitle': 'Bill your first client in under a minute',
  'landing.ctaBody': 'Bring a devnet wallet. We never ask for a seed phrase or private key.',
  'landing.ctaButton': 'Start a bill',

  'dashboard.eyebrow': 'On this device',
  'dashboard.title': 'Dashboard',
  'dashboard.subtitle':
    'Rupee totals for every bill you have written here. Payment status comes from the devnet chain, never from the browser.',
  'dashboard.judgeDemo': 'Judge demo',
  'dashboard.exitDemo': 'Exit demo',
  'dashboard.newBill': 'New bill',
  'dashboard.createdTitle': 'Bill {number} saved on this device',
  'dashboard.createdBody':
    'Copy its signed pay link from the list below and send it to your client. The server signs the link, so the bill cannot be edited in transit.',
  'dashboard.storageTitle': 'This browser blocked bill storage',
  'dashboard.storageBody':
    'Bills still work for this session but will disappear on reload. Allow site data for this page, then reload.',
  'dashboard.demoTitle': 'Demo mode · sample bills',
  'dashboard.demoBody':
    'These five bills are labelled samples that ship with the app. They are not real payments, never touch your saved bills, and cannot be paid.',
  'dashboard.sampleBills': 'Sample bills',
  'dashboard.yourBills': 'Your bills',
  'dashboard.searchLabel': 'Search bills by client or number',
  'dashboard.searchPlaceholder': 'Search client or bill number',
  'dashboard.emptyTitle': 'No bills yet',
  'dashboard.emptyBody':
    'Your first bill takes under a minute: a client name, the work, an amount in rupees and the devnet wallet that gets paid.',
  'dashboard.emptyAction': 'Create your first bill',
  'dashboard.noMatchTitle': 'No bills match that search',
  'dashboard.noMatchBody': 'Search by client name, bill number or the work described.',
  'dashboard.clearSearch': 'Clear search',
  'dashboard.footnote':
    'Bills are stored in this browser’s IndexedDB. Clearing site data deletes them, so export a backup from Settings before you clear anything.',
  'dashboard.copyLink': 'Copy signed pay link',
  'dashboard.copied': 'Signed link copied',
  'dashboard.copyFailed': 'Select the link in the bill page instead',
  'dashboard.noLink': 'No signed link: create the bill again to share it.',
  'dashboard.sampleNoLink': 'Sample bill, no pay link',
  'dashboard.samplePill': 'Sample',
  'dashboard.loadingBills': 'Loading bills',

  'newBill.eyebrow': 'New bill',
  'newBill.title': 'Write a bill in rupees',
  'newBill.subtitle':
    'It stays on this device. You only need a devnet wallet address to receive the payment.',
  'newBill.saveErrorTitle': 'Could not save the bill',
  'newBill.checkFieldsTitle': 'Check the highlighted fields',
  'newBill.checkFieldsBody': 'Nothing was saved. Your draft is still here.',
  'newBill.signingMissing':
    'The server cannot sign bills yet. Set BILL_SIGNING_SECRET as an environment variable in the hosting settings before creating a pay link.',
  'newBill.genericSaveError':
    'The bill could not be saved. Check your connection and try again.',
  'newBill.yourClient': 'Your client',
  'newBill.clientName': 'Client name',
  'newBill.clientNameError': 'Add the client name that should appear on the bill.',
  'newBill.clientNote': 'What is this for',
  'newBill.clientNoteHint': 'A short line your client will see above the line items.',
  'newBill.dueDate': 'Due date',
  'newBill.dueDateHint': 'Overdue is worked out from this date and the chain.',
  'newBill.dueDateError': 'Pick the date this bill is due.',
  'newBill.billNumber': 'Bill number',
  'newBill.billNumberHint': 'Assigned when you save.',
  'newBill.lineItems': 'Line items',
  'newBill.addItem': 'Add item',
  'newBill.itemN': 'Item {n}',
  'newBill.remove': 'Remove',
  'newBill.removeAria': 'Remove line item {n}',
  'newBill.descAria': 'Description for item {n}',
  'newBill.qtyAria': 'Quantity for item {n}',
  'newBill.rateAria': 'Rate in rupees for item {n}',
  'newBill.itemsError': 'Add at least one line item with a description.',
  'newBill.itemsAmountError': 'Every line item needs a quantity and an amount above ₹0.',
  'newBill.wallet': 'Receiving devnet wallet',
  'newBill.walletHint':
    'Paste the public address only. We never ask for, and will not accept, a seed phrase or private key.',
  'newBill.walletValid': 'Looks like a valid Solana address.',
  'newBill.walletBannerTitle': 'Anyone with the bill link can see the bill',
  'newBill.walletBannerBody':
    'That includes the client name, the work described and the rupee amount.',
  'newBill.totalDue': 'Total due',
  'newBill.saving': 'Saving…',
  'newBill.save': 'Save bill',
  'newBill.preview': 'Preview',
  'newBill.notShared': 'Not shared yet',
  'newBill.previewNote':
    'Only the rupee total is fixed. The SOL or USDC amount is quoted live when your client opens the link.',

  'pay.testBannerTitle': 'Test network, no real money',
  'pay.testBannerBody':
    'This is a devnet demo. Payments use test SOL or test USDC and have no cash value.',
  'pay.sampleTitle': 'Pay this sample bill',
  'pay.samplePill': 'Judge demo',
  'pay.sampleNote': 'A labelled sample from the judge demo, not a real invoice.',
  'pay.sampleCannotPayTitle': 'Sample bills cannot be paid',
  'pay.sampleCannotPayBody':
    'The quote is live and bound to this sample’s reference, but only a bill created with a signed link can take a devnet payment. Create a real bill to try the wallet and QR path.',
  'pay.backDashboard': 'Back to dashboard',
  'pay.createPayable': 'Create a payable bill',
  'pay.linkedRef': 'This quote is tied to reference {ref}…',
  'pay.linkInvalidTitle': 'This bill link is not valid',
  'pay.linkInvalidBody':
    'The link was changed or signed by another deployment. Ask the freelancer to send a fresh link — nothing is shown from an unverified link.',
  'pay.signingTitle': 'Bill links are not configured on this server',
  'pay.signingBody':
    'The freelancer needs the server to have BILL_SIGNING_SECRET set before a pay link can be verified. No amount is shown without a verified bill.',
  'pay.networkTitle': 'Could not reach the server',
  'pay.openErrorTitle': 'The bill could not be opened',
  'pay.pageEyebrow': 'Payment page',
  'pay.whatIsTitle': 'What is Rupee Invoice?',
  'pay.payTitle': 'Pay this bill',
  'pay.signedPill': 'Signed link',
  'pay.billFrom': 'Bill {number} from your freelancer. Anyone with this link can read it.',
  'pay.confirmedTitle': 'Paid on devnet',
  'pay.quotedAt':
    'Quoted {date}',
  'pay.explorerLink': 'Open the transaction on the devnet explorer',
  'pay.verifiedNote': 'Verified by the server against the signed quote. Test network, no real money.',
  'pay.exceptionTitle': 'This payment is an exception, not a payment',
  'pay.overdueTitle': 'This bill is past its due date',
  'pay.overdueBody': 'No payment has arrived for this bill’s reference yet.',
  'pay.payFromWallet': 'Pay from a wallet',
  'pay.quotePending': 'The pay button appears once a live quote is available.',
  'pay.checkDevnet': 'Check devnet for payment',
  'pay.checking': 'Checking devnet…',
  'pay.lockNote':
    'This page never decides that a bill is paid. The server checks devnet and the signed quote.',

  'quote.payWith': 'Pay with',
  'quote.tokenHint': 'SOL is the native coin; test USDC is a dollar-like test token. Both are devnet-only.',
  'quote.testUsdc': 'Test USDC',
  'quote.sol': 'SOL',
  'quote.loadingAria': 'Loading quote',
  'quote.errorTitle': 'Could not load a live quote',
  'quote.offlineTitle': 'You are offline',
  'quote.rateLimitedTitle': 'CoinGecko rate limit reached',
  'quote.keyTitle': 'Live rates are unavailable',
  'quote.offlineBody': 'Reconnect to get a current rate. No amount is shown without one.',
  'quote.keyHint':
    'The server needs a valid CoinGecko Analyst key as the COINGECKO_API_KEY secret. Rates are never guessed.',
  'quote.retryAfter': 'Try again in {seconds}s.',
  'quote.forLabel': 'for',
  'quote.quoted': 'Quoted {time}',
  'quote.rateLocked': 'Rate locked for {time}',
  'quote.rateExpired': 'Rate expired',
  'quote.expiredTitle': 'This quote has expired',
  'quote.expiredUnpaid':
    'The rate is only good for two minutes. Use a fresh rate to pay now; a check for a payment that already happened keeps this quote.',
  'quote.expiredKept':
    'The payment keeps these figures, so a check still verifies against the amount that was paid.',
  'quote.refresh': 'Refresh',
  'quote.useFresh': 'Use a fresh rate',
  'quote.refreshRate': 'Refresh rate',
  'quote.keptTitle': 'Quote kept for this payment',
  'quote.keptBody':
    'These are the figures this bill was quoted at. Every later check compares devnet with this signed amount, so a moving rate cannot turn a correct payment into an underpayment.',
  'quote.signingMissingTitle': 'Payments are not configured',
  'quote.signingMissingBody':
    'This deployment has no signing secret, so the amount cannot be verified after payment. Add BILL_SIGNING_SECRET as an environment variable in the hosting settings before taking payments.',
  'quote.pegBreachedTitle': 'Test USDC is {percent}% off $1',
  'quote.pegBreachedBody':
    'It is priced at ${price} against a $1 peg, outside the 1% guard. Treat the dollar value of this quote as approximate.',
  'quote.pegWithin': 'USDC peg at ${price} · within 1%',
  'quote.cachedRate': 'Rate served from the 60-second cache',
  'quote.freshRate': 'Fresh from CoinGecko',
  'quote.dataAt': 'data {time}',
  'quote.offlineNote': 'Offline. The quote will refresh when the connection returns.',

  'payWallet.connectFirst': 'Connect a wallet first.',
  'payWallet.wrongNetwork': 'Your wallet is on the wrong network. Switch it to Solana devnet, then connect again.',
  'payWallet.insufficientFunds': 'Your wallet does not have enough test SOL for this payment and the network fee. Get free devnet SOL, then try again.',
  'payWallet.signatureDeclined': 'The wallet signature was declined. Approve the transfer in your wallet, or try again when you are ready.',
  'payWallet.rpcUnavailable': 'Solana devnet could not be reached. Check your connection and try again in a moment.',
  'payWallet.needQuote': 'Payments need a signed quote from the server.',
  'payWallet.quoteExpired': 'This quote expired. Refresh the rate before paying.',
  'payWallet.signing': 'Confirm in your wallet…',
  'payWallet.waiting': 'Waiting for devnet confirmation…',
  'payWallet.pay': 'Pay {amount} {token}',
  'payWallet.connectHint': 'Connect a devnet wallet above to pay from this device.',
  'payWallet.signHint': 'Your wallet will show the amount before you sign. Devnet only.',
  'payWallet.checking': 'Checking devnet for the bill’s reference…',
  'payWallet.noPaymentYet':
    'No devnet payment has appeared yet. If you just paid, check again in a moment.',
  'payWallet.checkAgain': 'Check payment again',
  'payWallet.verified': 'Verified on devnet',
  'payWallet.viewTx': 'View the transaction on devnet',
  'payWallet.walletFailed':
    'The wallet did not complete the transfer. Nothing was marked paid.',
  'payWallet.checkFailed': 'The payment check failed.',

  'qr.failed': 'The QR could not be drawn. Use the wallet button instead.',
  'qr.drawing': 'Drawing QR…',
  'qr.alt': 'Solana Pay QR for {amount} {token} to bill {number}',
  'qr.caption':
    'Scan with any Solana Pay wallet. It pays {amount} {token} to this bill’s reference.',

  'pay.devnetHelpTitle': 'How to pay on devnet',
  'pay.devnetHelpInstall': 'Install Phantom or Solflare, then connect it here or scan the QR.',
  'pay.devnetHelpNetwork': 'Switch the wallet network to Solana devnet.',
  'pay.devnetHelpFaucet': 'Get free test SOL from the Solana faucet.',
  'pay.devnetHelpPay': 'Choose SOL or test USDC, review the amount, and approve the transfer.',

  'settings.eyebrow': 'Settings',
  'settings.title': 'Language, backup and about',
  'settings.subtitle': 'Everything on this page lives on your device. There is no account to manage.',
  'settings.appTitle': 'App',
  'settings.languageTitle': 'Language',
  'settings.languageBody':
    'Switch between English and Tamil. The choice is remembered on this device and applies to every screen.',
  'settings.backupTitle': 'Backup and restore',
  'settings.backupBody':
    'Bills live only in this browser. Export a JSON file before you clear site data, and import it on another device. Demo samples are never included.',
  'settings.export': 'Export bills JSON',
  'settings.import': 'Import a backup',
  'settings.importLabel': 'Import a Rupee Invoice backup',
  'settings.billCount': '{count} bill on this device',
  'settings.billCountPlural': '{count} bills on this device',
  'settings.exported': 'Exported {count} bill.',
  'settings.exportedPlural': 'Exported {count} bills.',
  'settings.exportBlocked': 'The browser blocked the download. Allow downloads and try again.',
  'settings.backupInvalidJson': 'That file is not valid JSON.',
  'settings.backupForeign': 'That file is not a Rupee Invoice backup.',
  'settings.backupVersion': 'That backup was made by an incompatible version.',
  'settings.backupNoBills': 'The backup does not contain a list of bills.',
  'settings.importNoValid': 'No valid bills were found in that file.',
  'settings.importFailed': 'The bills could not be written to this browser.',
  'settings.importIncomplete': 'Saved {count} bills, but the browser refused the rest.',
  'settings.imported': 'Imported {count} bill',
  'settings.importedPlural': 'Imported {count} bills',
  'settings.skipped': ', skipped {count} invalid row',
  'settings.skippedPlural': ', skipped {count} invalid rows',
  'settings.aboutTitle': 'About Rupee Invoice',
  'settings.aboutBody':
    'A rupee-first bill for student freelancers in India. Your client pays on Solana devnet; the server verifies the transfer before a bill can ever show as Paid.',
  'settings.version': 'Version',
  'settings.versionValue': '0.1.0 · devnet only',
  'settings.storage': 'Storage',
  'settings.storageValue': 'This browser only',
  'settings.noSeed':
    'We never ask for a seed phrase or private key, and no secret ever reaches the browser.',
  'settings.notEncrypted': 'Bills are not encrypted: anyone with a bill link can read it.',
  'settings.explorer': 'Devnet explorer',
  'settings.testBanner':
    'Rupee Invoice runs on Solana devnet with test USDC. Nothing here is financial advice, and no real money moves through this app.',

  'tokenCheck.eyebrow': 'Read-only',
  'tokenCheck.title': 'Token check',
  'tokenCheck.subtitle':
    'Paste any mainnet Solana token mint to see whether Rupee Invoice would accept it, and the exact rule that decided it.',
  'tokenCheck.readOnlyTitle': 'This page cannot create a payment',
  'tokenCheck.readOnlyBody':
    'A token check only reads CoinGecko data. It never signs, quotes or settles anything.',
  'tokenCheck.formLabel': 'Solana mainnet mint',
  'tokenCheck.formHint':
    'The token’s 32-byte base58 mint, not a pool or a wallet. Example: the USDC mint, EPjFWdd5…ZwyTDt1v.',
  'tokenCheck.check': 'Check token',
  'tokenCheck.checking': 'Checking CoinGecko…',
  'tokenCheck.loading': 'Reading the price and top pool from CoinGecko…',
  'tokenCheck.errorUnavailable': 'Live token data is unavailable',
  'tokenCheck.errorRateLimited': 'CoinGecko rate limit reached',
  'tokenCheck.errorNotFound': 'No Solana token found for that mint',
  'tokenCheck.errorNetwork': 'Could not reach the server',
  'tokenCheck.errorInvalid': 'That mint cannot be checked',
  'tokenCheck.errorGeneric': 'The token check failed',
  'tokenCheck.reported': 'What CoinGecko reported',
  'tokenCheck.price': 'Price',
  'tokenCheck.topPoolReserve': 'Top-pool reserve',
  'tokenCheck.topPool': 'Top pool',
  'tokenCheck.dex': 'DEX: {dex}',
  'tokenCheck.volume': 'Pool volume, 24h',
  'tokenCheck.reserveAll': 'Reserve across all pools',
  'tokenCheck.decimals': 'Decimals',
  'tokenCheck.mint': 'Mint',
  'tokenCheck.openExplorer': 'Open the mint on the Solana explorer',
  'tokenCheck.rulePrice': 'CoinGecko reports a USD price',
  'tokenCheck.ruleFloor': 'Top pool holds at least {floor}',
  'tokenCheck.checked': 'Checked {time} · {source}',
  'tokenCheck.cached': 'served from the 60-second cache',
  'tokenCheck.fresh': 'fresh from CoinGecko',
  'tokenCheck.acceptedTitle': 'Accepted by the token rule',
  'tokenCheck.rejectedTitle': 'Rejected by the token rule',
  'tokenCheck.reasonNoPrice':
    'CoinGecko reports no usable USD price for this mint, so the token is rejected.',
  'tokenCheck.reasonNoPool':
    'CoinGecko reports no active Solana pool with a reserve for this mint, so the token is rejected.',
  'tokenCheck.reasonThin':
    'The top pool holds {reserve}, below the {floor} floor, so the token is rejected.',
  'tokenCheck.reasonAccepted':
    'The top pool holds {reserve}, above the {floor} floor, and CoinGecko reports a live USD price.',
  'tokenCheck.notReported': 'Not reported',
  'tokenCheck.noReserve': 'No reserve reported',
  'tokenCheck.noPool': 'No active pool',
  'tokenCheck.noSymbol': 'No symbol',
  'tokenCheck.unnamed': 'Unnamed token',
  'tokenCheck.ruleTitle': 'The acceptance rule',
  'tokenCheck.rule1Label': 'Top-pool liquidity floor',
  'tokenCheck.rule2Value': 'Must exist',
  'tokenCheck.retryIn': 'Try again in {seconds}s.',
  'tokenCheck.rule1Body':
    'The most liquid Solana pool for the mint must hold at least 50,000 USD of reserves. Below that, the token is rejected.',
  'tokenCheck.rule2Label': 'Price and liquidity required',
  'tokenCheck.rule2Body':
    'If CoinGecko returns no price, no pool or no reserve figure, the token is rejected rather than guessed at.',
  'tokenCheck.rule3Label': 'Stablecoin peg guard',
  'tokenCheck.rule3Body':
    'On the pay page a stablecoin counts as a dollar only within 1% of $1. This check reports the price it sees; it never rounds it to one.',
  'tokenCheck.emptyMint': 'Paste a Solana mint address first.',
  'tokenCheck.keyHint':
    'The server needs a valid CoinGecko key as the COINGECKO_API_KEY secret. Token data is never guessed.',
  'tokenCheck.noPaymentTitle': 'Token Check does not add a payment token',
  'tokenCheck.noPaymentBody':
    'Bills are still quoted and paid in SOL or test USDC on devnet. An accepted mint here shows how the liquidity rule judges it; it does not become a way to pay a bill, and nothing on this page is financial advice.',
  'tokenCheck.footer': 'Test network, no real money.',

  'receipt.testBanner': 'Receipts show devnet transactions only.',
  'receipt.eyebrow': 'Receipt',
  'receipt.paidTitle': '{number} · paid on devnet',
  'receipt.paymentEyebrow': 'Payment',
  'receipt.forBill': 'For a bill of {amount}',
  'receipt.paid': 'Paid',
  'receipt.rateUsed': 'Rate used',
  'receipt.rateTaken': 'Rate taken',
  'receipt.confirmed': 'Confirmed',
  'receipt.verified': 'Verified',
  'receipt.onDevnet': 'On devnet',
  'receipt.rateMissing': 'Rate not recorded',
  'receipt.transaction': 'Transaction',
  'receipt.openTx': 'Open the transaction on the devnet explorer',
  'receipt.verifiedNote':
    'The server read devnet for this bill’s reference and matched the recipient, token and amount against the signed quote. Test network, no real money.',
  'receipt.noTitle': 'No verified receipt for this bill',
  'receipt.noBody':
    'A receipt is created only from a payment the server verified on devnet: recipient, token mint, amount and a successful transaction. Nothing is shown until then.',
  'receipt.notVerifiedYet':
    'The server has not verified a payment for this bill’s reference yet.',
  'receipt.billLine': '{number} · {amount}',
  'receipt.deviceLocalTitle': 'Receipts are device-local',
  'receipt.deviceLocalBody':
    'Rupee Invoice keeps bills in this browser, so a receipt is only readable on the device that holds the bill.',
  'receipt.openDashboard': 'Open the dashboard',

  'notFound.title': 'This page does not exist',
  'notFound.body':
    'Check the link, or start again from the dashboard. Bill links are created by Rupee Invoice itself.',
  'notFound.action': 'Go to dashboard',

  'value.eyebrow': 'Value since paid',
  'value.then': 'At payment',
  'value.now': 'Now',
  'value.change': 'Change',
  'value.cannot': 'Cannot verify',
  'value.cannotBody':
    'CoinGecko price history is unavailable right now, so the change since payment cannot be shown.',
  'value.sparklineAria': 'Seven-day {asset} price in rupees',
  'value.infoOnly': 'Information only, not advice',
  'value.loading': 'Reading CoinGecko price history…',

  'vol.title': 'Volatility shield',
  'vol.moved': 'SOL moved {change} in the last 24 hours.',
  'vol.week': 'Over 7 days it moved {change}.',
  'vol.suggest':
    'That is more than 5% in a day. Billing in test USDC removes this swing for your client.',
  'vol.calm':
    'Within the 5% daily band, so the rupee amount is steady enough to quote.',
  'vol.unavailable': 'Price history is unavailable, so no volatility reading is shown.',
  'vol.loading': 'Reading SOL price history…',
  'vol.buffer': 'Price buffer',
  'vol.bufferHint':
    'Optional, 0 to 3%. It is signed into the bill and added to the quoted amount, so a small rate move before your client pays is covered.',
  'vol.bufferPercent': '{percent}%',
  'vol.bufferValue': '{amount} added at the current rate',

  'pay.billAmount': 'Bill amount',
  'pay.bufferLine': 'Price buffer ({percent})',
  'pay.payTotal': 'Pay total',
  'receipt.bufferLine': 'Price buffer ({percent})',
  'receipt.quotedTotal': 'Quoted total',
  'receipt.valueTitle': 'Value since paid',
} as const;

export const ta: Record<keyof typeof en, string> = {
  'brand.name': 'ரூபி இன்வாய்ஸ்',
  'brand.tagline': 'ரூபியில் பில் எழுதுங்கள். சோலானாவில் பணம் பெறுங்கள்.',
  'nav.dashboard': 'டாஷ்போர்டு',
  'nav.newBill': 'புதிய பில்',
  'nav.tokenCheck': 'டோக்கன் சரிபார்ப்பு',
  'nav.settings': 'அமைப்புகள்',
  'a11y.skip': 'உள்ளடக்கத்திற்குச் செல்',
  'a11y.mainNav': 'முதன்மை',
  'a11y.home': '{name} முகப்பு',
  'lang.label': 'மொழி',
  'lang.en': 'English',
  'lang.ta': 'தமிழ்',

  'status.unpaid': 'செலுத்தப்படவில்லை',
  'status.paid': 'செலுத்தப்பட்டது',
  'status.overdue': 'தவணை கடந்தது',
  'status.exception': 'விதிவிலக்கு',
  'safety.testNetwork': 'சோதனை நெட்வொர்க், உண்மையான பணம் இல்லை',
  'safety.notAdvice': 'இது நிதி ஆலோசனை அல்ல',
  'safety.devnetOnly': 'devnet மட்டும். இந்த ஆப்பில் உண்மையான பணம் செல்லாது.',
  'attribution.dataBy': 'Coingecko வழங்கும் தரவு',
  'common.dismiss': 'மூடிவிடு',
  'common.retry': 'மீண்டும் முயற்சி',
  'common.tryAgain': 'மீண்டும் முயற்சிக்கவும்',
  'common.print': 'ரசீதை அச்சிடு',
  'common.billOne': 'பில்',
  'common.billMany': 'பில்கள்',
  'common.optional': 'விருப்பம்',
  'footer.builtFor': 'CoinGecko × Superteam Long Tail ஹேக்கத்தானுக்காக உருவாக்கப்பட்டது.',
  'footer.solanaPayDocs': 'Solana Pay ஆவணங்கள்',

  'wallet.looking': 'சோலானா வாலெட்டைத் தேடுகிறது…',
  'wallet.disconnect': 'இணைப்பைத் துண்டி',
  'wallet.noWalletTitle': 'இந்த உலாவியில் சோலானா வாலெட் இல்லை',
  'wallet.noWalletBody':
    'Phantom அல்லது Solflare நிறுவி வாலெட்டில் இருந்து செலுத்துங்கள், அல்லது மொபைல் வாலெட்டில் Solana Pay QR-ஐ ஸ்கேன் செய்யுங்கள்.',
  'wallet.connect': '{name} இணை',
  'wallet.refused': 'வாலெட் இணைப்பை மறுத்தது.',

  'walletErr.empty': 'பணம் பெற வேண்டிய devnet வாலெட் முகவரியை உள்ளிடுங்கள்.',
  'walletErr.seed_phrase':
    'இது சீட் ஃப்ரேஸ் போல் தெரிகிறது. எங்கும் அதை ஒட்ட வேண்டாம் — இந்த ஆப்பிற்கு உங்கள் பொது வாலெட் முகவரி மட்டுமே தேவை.',
  'walletErr.private_key':
    'இது தனிப்பட்ட கீ போல் தெரிகிறது. அதை யாருக்கும் கொடுக்க வேண்டாம். பகிரலாம் என்பது பொது முகவரி மட்டுமே.',
  'walletErr.base58_charset':
    'சோலானா முகவரியில் base58 எழுத்துகள் மட்டுமே இருக்கும் (0, O, I, l இல்லை). முகவரியைச் சரிபார்த்து மீண்டும் ஒட்டுங்கள்.',
  'walletErr.not_32_bytes':
    'சோலானா முகவரி 32 பைட் base58 தரவு. இது தவறான நீளம் — வாலெட் ஆப்பிலிருந்து நகலெடுங்கள்.',

  'billing.invoice': 'விலைப்பட்டியல்',
  'billing.sampleBill': 'மாதிரி பில்',
  'billing.due': 'தேதி {date}',
  'billing.billedTo': 'பில் யாருக்கு',
  'billing.lineItem': 'வரி உருப்படி',
  'billing.totalDue': 'மொத்த நிலுவை',
  'billing.paidOnDevnet': 'சோலானா devnet-ல் செலுத்தப்பட்டது',
  'billing.devnetInvoice': 'சோலானா devnet விலைப்பட்டியல்',
  'billing.illustrationOnly': 'விளக்க மாதிரி மட்டுமே',

  'landing.badge': 'CoinGecko × Superteam Long Tail · Consumer Apps',
  'landing.titleA': 'ரூபியில் பில் எழுதுங்கள்.',
  'landing.titleB': 'சோலானாவில் பணம் பெறுங்கள்.',
  'landing.intro':
    'இந்தியாவின் மாணவ ஃப்ரீலான்ஸர்களுக்கான ஒரு பக்க பில், வாடிக்கையாளர் SOL அல்லது devnet USDC-ல் செலுத்த ஒரே இணைப்பு. ரூபாய் தொகை நேரடி விலையில் ஒப்பிடப்படுகிறது; ரசீது சங்கிலி பதிவைச் சரியாகக் காட்டுகிறது.',
  'landing.createBill': 'பில் உருவாக்கு',
  'landing.judgeDemo': 'வாலெட் இல்லாமல் நடுவர் டெமோவை முயற்சி செய்',
  'landing.noSignup': 'பதிவு தேவையில்லை. பில்கள் உங்கள் சாதனத்திலேயே இருக்கும்.',
  'landing.sampleNote': 'நடுவர் டெமோவுடன் சேர்க்கப்பட்ட மாதிரி பில்.',
  'landing.stepsTitle': 'மூன்று படிகள், ஒரே உண்மை',
  'landing.step1Title': 'ரூபியில் பில் எழுதுங்கள்',
  'landing.step1Body':
    'வாடிக்கையாளர் பெயர், சில வரிகள், தேதி, பணம் பெற வேண்டிய devnet வாலெட். ஒரு நிமிடத்திற்குள், கணக்கு இல்லாமல்.',
  'landing.step2Title': 'ஒரு இணைப்பை அனுப்புங்கள்',
  'landing.step2Body':
    'உங்கள் வாடிக்கையாளர் அதைத் திறந்து SOL அல்லது devnet USDC தேர்ந்தெடுத்து, இரண்டு நிமிடங்களுக்குச் செல்லுபடியாகும் நேரடி ரூபாய் தொகையைப் பார்ப்பார்.',
  'landing.step3Title': 'சங்கிலியே முடிவு செய்கிறது',
  'landing.step3Body':
    'எங்கள் சர்வர் அந்த பில்லின் ரெஃபரன்ஸுக்கான பரிவர்த்தனையைப் படிக்கிறது. சரிபார்க்கப்பட்ட பணப்பரிமாற்றம் மட்டுமே Paid ஆகும் — மற்றவை விதிவிலக்குகள்.',
  'landing.checksTitle': 'ஒரு பணம் எப்போது கணக்கில் வரும்',
  'landing.checksBody':
    'பில் செலுத்தப்பட்டதா என்பதை உலாவி முடிவு செய்யாது. தொகை, விலை, டோக்கன் தரவு சர்வரிலிருந்து வரும்; பணம் சங்கிலியிலிருந்து வரும்.',
  'landing.devnetTitle': 'சோலானா devnet-ல் இயங்குகிறது',
  'landing.devnetBody':
    'சோதனை USDC மற்றும் devnet SOL மட்டும். இங்கு உண்மையான பணம் செல்லாது, இது நிதி ஆலோசனையும் அல்ல.',
  'landing.check1Title': 'கையொப்பமிட்ட இணைப்புகள்',
  'landing.check1Body':
    'ஒவ்வொரு பில்லும் சர்வரில் கையொப்பமிடப்படுகிறது; மாற்றப்பட்ட இணைப்பு எந்தத் தொகையும் காட்டாமல் நிராகரிக்கப்படும்.',
  'landing.check2Title': 'பெறுநர், டோக்கன், தொகை',
  'landing.check2Body':
    'பணம் பில்லின் வாலெட், மிண்ட், ஒப்பிடப்பட்ட டோக்கன் தொகை ஆகியவற்றுடன் பொருந்த வேண்டும். குறைவான அல்லது தவறான டோக்கன் பரிமாற்றங்கள் விதிவிலக்குகள்.',
  'landing.check3Title': 'டோக்கன்களுக்கான பணப்புழக்க விதி',
  'landing.check3Body':
    'CoinGecko உண்மையான விலையையும், முதன்மை பூலில் குறைந்தது $50,000 இருப்பையும் காட்டினால் மட்டுமே Token Check mainnet மிண்ட்டை ஏற்கும்.',
  'landing.ctaTitle': 'உங்கள் முதல் வாடிக்கையாளருக்கு ஒரு நிமிடத்தில் பில் எழுதுங்கள்',
  'landing.ctaBody':
    'devnet வாலெட்டைக் கொண்டு வாருங்கள். சீட் ஃப்ரேஸ் அல்லது தனிப்பட்ட கீ எப்போதும் கேட்க மாட்டோம்.',
  'landing.ctaButton': 'பில் தொடங்கு',

  'dashboard.eyebrow': 'இந்தச் சாதனத்தில்',
  'dashboard.title': 'டாஷ்போர்டு',
  'dashboard.subtitle':
    'இங்கு எழுதிய ஒவ்வொரு பில்லின் ரூபாய் மொத்தங்கள். செலுத்தும் நிலை devnet சங்கிலியிலிருந்து வரும், உலாவியிலிருந்து அல்ல.',
  'dashboard.judgeDemo': 'நடுவர் டெமோ',
  'dashboard.exitDemo': 'டெமோவிலிருந்து வெளியேறு',
  'dashboard.newBill': 'புதிய பில்',
  'dashboard.createdTitle': 'பில் {number} இந்தச் சாதனத்தில் சேமிக்கப்பட்டது',
  'dashboard.createdBody':
    'கீழே உள்ள பட்டியலிலிருந்து கையொப்பமிட்ட பே லிங்கை நகலெடுத்து வாடிக்கையாளருக்கு அனுப்புங்கள். சர்வர் இணைப்பில் கையொப்பமிடுவதால், பில் வழியில் மாற்றப்பட முடியாது.',
  'dashboard.storageTitle': 'இந்த உலாவி பில் சேமிப்பைத் தடுத்தது',
  'dashboard.storageBody':
    'இந்த அமர்வில் பில்கள் வேலை செய்யும், ஆனால் மீண்டும் ஏற்றும்போது மறைந்துவிடும். இந்தப் பக்கத்திற்கு தளத் தரவை அனுமதித்து மீண்டும் ஏற்றுங்கள்.',
  'dashboard.demoTitle': 'டெமோ பயன்முறை · மாதிரி பில்கள்',
  'dashboard.demoBody':
    'இந்த ஐந்து பில்களும் ஆப்புடன் வரும் மாதிரிகள். அவை உண்மையான பணம் அல்ல, சேமித்த பில்களைத் தொடாது, செலுத்தவும் முடியாது.',
  'dashboard.sampleBills': 'மாதிரி பில்கள்',
  'dashboard.yourBills': 'உங்கள் பில்கள்',
  'dashboard.searchLabel': 'வாடிக்கையாளர் அல்லது பில் எண்ணால் தேடுங்கள்',
  'dashboard.searchPlaceholder': 'வாடிக்கையாளர் அல்லது பில் எண்ணைத் தேடுங்கள்',
  'dashboard.emptyTitle': 'இன்னும் பில்கள் இல்லை',
  'dashboard.emptyBody':
    'முதல் பில் ஒரு நிமிடத்திற்குள்: வாடிக்கையாளர் பெயர், வேலை, ரூபாய் தொகை, பணம் பெறும் devnet வாலெட்.',
  'dashboard.emptyAction': 'உங்கள் முதல் பில்லை உருவாக்குங்கள்',
  'dashboard.noMatchTitle': 'அந்தத் தேடலுக்கு பில்கள் இல்லை',
  'dashboard.noMatchBody': 'வாடிக்கையாளர் பெயர், பில் எண் அல்லது வேலை விவரத்தால் தேடுங்கள்.',
  'dashboard.clearSearch': 'தேடலை அழி',
  'dashboard.footnote':
    'பில்கள் இந்த உலாவியின் IndexedDB-ல் இருக்கும். தளத் தரவை அழித்தால் அவை போய்விடும்; அழிக்கும் முன் அமைப்புகளில் இருந்து பேக்கப் எடுங்கள்.',
  'dashboard.copyLink': 'கையொப்பமிட்ட பே லிங்கை நகலெடு',
  'dashboard.copied': 'கையொப்பமிட்ட இணைப்பு நகலெடுக்கப்பட்டது',
  'dashboard.copyFailed': 'பில் பக்கத்தில் இணைப்பைத் தேர்ந்தெடுங்கள்',
  'dashboard.noLink': 'கையொப்பமிட்ட இணைப்பு இல்லை: பகிர மீண்டும் பில்லை உருவாக்குங்கள்.',
  'dashboard.sampleNoLink': 'மாதிரி பில், பே லிங்க் இல்லை',
  'dashboard.samplePill': 'மாதிரி',
  'dashboard.loadingBills': 'பில்களை ஏற்றுகிறது',

  'newBill.eyebrow': 'புதிய பில்',
  'newBill.title': 'ரூபியில் பில் எழுதுங்கள்',
  'newBill.subtitle':
    'இது இந்தச் சாதனத்திலேயே இருக்கும். பணம் பெற ஒரு devnet வாலெட் முகவரி மட்டும் தேவை.',
  'newBill.saveErrorTitle': 'பில்லைச் சேமிக்க முடியவில்லை',
  'newBill.checkFieldsTitle': 'குறித்த புலங்களைச் சரிபார்க்கவும்',
  'newBill.checkFieldsBody': 'எதுவும் சேமிக்கப்படவில்லை. உங்கள் வரைவு இங்கேயே உள்ளது.',
  'newBill.signingMissing':
    'சர்வரால் இன்னும் பில்களில் கையொப்பமிட முடியவில்லை. பே லிங்க் உருவாக்க BILL_SIGNING_SECRET என்பதை ஹோஸ்டிங் அமைப்புகளில் environment variable-ஆக அமைக்க வேண்டும்.',
  'newBill.genericSaveError':
    'பில்லைச் சேமிக்க முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.',
  'newBill.yourClient': 'உங்கள் வாடிக்கையாளர்',
  'newBill.clientName': 'வாடிக்கையாளர் பெயர்',
  'newBill.clientNameError': 'பில்லில் காட்ட வேண்டிய வாடிக்கையாளர் பெயரைச் சேர்க்கவும்.',
  'newBill.clientNote': 'இது எதற்காக',
  'newBill.clientNoteHint': 'வரிகளுக்கு மேலே வாடிக்கையாளர் பார்க்கும் ஒரு சிறு வரி.',
  'newBill.dueDate': 'செலுத்த வேண்டிய தேதி',
  'newBill.dueDateHint': 'தவணை கடந்ததா என்பது இந்தத் தேதி மற்றும் சங்கிலியிலிருந்து கணக்கிடப்படும்.',
  'newBill.dueDateError': 'இந்தப் பில் செலுத்த வேண்டிய தேதியைத் தேர்ந்தெடுங்கள்.',
  'newBill.billNumber': 'பில் எண்',
  'newBill.billNumberHint': 'சேமிக்கும்போது வழங்கப்படும்.',
  'newBill.lineItems': 'வரி உருப்படிகள்',
  'newBill.addItem': 'உருப்படி சேர்',
  'newBill.itemN': 'உருப்படி {n}',
  'newBill.remove': 'நீக்கு',
  'newBill.removeAria': 'வரி உருப்படி {n}-ஐ நீக்கு',
  'newBill.descAria': 'உருப்படி {n}-ன் விவரம்',
  'newBill.qtyAria': 'உருப்படி {n}-ன் அளவு',
  'newBill.rateAria': 'உருப்படி {n}-ன் ரூபாய் விலை',
  'newBill.itemsError': 'விவரத்துடன் குறைந்தது ஒரு வரி உருப்படியைச் சேர்க்கவும்.',
  'newBill.itemsAmountError':
    'ஒவ்வொரு வரி உருப்படிக்கும் அளவும் ₹0-ஐ விட அதிகமான தொகையும் தேவை.',
  'newBill.wallet': 'பணம் பெறும் devnet வாலெட்',
  'newBill.walletHint':
    'பொது முகவரியை மட்டும் ஒட்டுங்கள். சீட் ஃப்ரேஸ் அல்லது தனிப்பட்ட கீயை நாங்கள் கேட்கவும் மாட்டோம், ஏற்கவும் மாட்டோம்.',
  'newBill.walletValid': 'சரியான சோலானா முகவரி போல் தெரிகிறது.',
  'newBill.walletBannerTitle': 'பில் இணைப்பு உள்ள யாரும் பில்லைப் பார்க்கலாம்',
  'newBill.walletBannerBody': 'அதில் வாடிக்கையாளர் பெயர், வேலை விவரம், ரூபாய் தொகை அடங்கும்.',
  'newBill.totalDue': 'மொத்த நிலுவை',
  'newBill.saving': 'சேமிக்கிறது…',
  'newBill.save': 'பில்லைச் சேமி',
  'newBill.preview': 'முன்னோட்டம்',
  'newBill.notShared': 'இன்னும் பகிரப்படவில்லை',
  'newBill.previewNote':
    'ரூபாய் மொத்தம் மட்டுமே நிலையானது. வாடிக்கையாளர் இணைப்பைத் திறக்கும்போது SOL அல்லது USDC தொகை நேரடியாக ஒப்பிடப்படும்.',

  'pay.testBannerTitle': 'சோதனை நெட்வொர்க், உண்மையான பணம் இல்லை',
  'pay.testBannerBody':
    'இது devnet டெமோ. சோதனை SOL அல்லது சோதனை USDC பயன்படும்; இவற்றுக்கு பண மதிப்பு இல்லை.',
  'pay.sampleTitle': 'இந்த மாதிரி பில்லைச் செலுத்துங்கள்',
  'pay.samplePill': 'நடுவர் டெமோ',
  'pay.sampleNote': 'நடுவர் டெமோவின் மாதிரி, உண்மையான விலைப்பட்டியல் அல்ல.',
  'pay.sampleCannotPayTitle': 'மாதிரி பில்களைச் செலுத்த முடியாது',
  'pay.sampleCannotPayBody':
    'இந்த மாதிரியின் ரெஃபரன்ஸுக்கு விலை நேரடியாக இணைக்கப்பட்டுள்ளது, ஆனால் கையொப்பமிட்ட இணைப்பால் உருவான பில் மட்டுமே devnet பணத்தை ஏற்கும். வாலெட் மற்றும் QR பாதையை முயற்சிக்க உண்மையான பில் ஒன்றை உருவாக்குங்கள்.',
  'pay.backDashboard': 'டாஷ்போர்டுக்குத் திரும்பு',
  'pay.createPayable': 'செலுத்தக்கூடிய பில் உருவாக்கு',
  'pay.linkedRef': 'இந்த விலை ரெஃபரன்ஸ் {ref}-உடன் இணைக்கப்பட்டுள்ளது…',
  'pay.linkInvalidTitle': 'இந்த பில் இணைப்பு செல்லாதது',
  'pay.linkInvalidBody':
    'இணைப்பு மாற்றப்பட்டுள்ளது அல்லது வேறு டிப்ளாய்மென்ட்டில் கையொப்பமிடப்பட்டது. ஃப்ரீலான்ஸரிடம் புதிய இணைப்பைக் கேளுங்கள் — சரிபார்க்கப்படாத இணைப்பிலிருந்து எதுவும் காட்டப்படாது.',
  'pay.signingTitle': 'இந்த சர்வரில் பில் இணைப்புகள் அமைக்கப்படவில்லை',
  'pay.signingBody':
    'பே லிங்க் சரிபார்க்கப்பட சர்வரில் BILL_SIGNING_SECRET அமைக்கப்பட வேண்டும். சரிபார்க்கப்பட்ட பில் இல்லாமல் எந்தத் தொகையும் காட்டப்படாது.',
  'pay.networkTitle': 'சர்வரை அணுக முடியவில்லை',
  'pay.openErrorTitle': 'பில்லைத் திறக்க முடியவில்லை',
  'pay.pageEyebrow': 'பணப் பக்கம்',
  'pay.whatIsTitle': 'Rupee Invoice என்றால் என்ன?',
  'pay.payTitle': 'இந்தப் பில்லைச் செலுத்துங்கள்',
  'pay.signedPill': 'கையொப்பமிட்ட இணைப்பு',
  'pay.billFrom': 'உங்கள் ஃப்ரீலான்ஸரின் பில் {number}. இந்த இணைப்பு உள்ள யாரும் இதைப் படிக்கலாம்.',
  'pay.confirmedTitle': 'devnet-ல் செலுத்தப்பட்டது',
  'pay.quotedAt': '{date} அன்று ஒப்பிடப்பட்டது',
  'pay.explorerLink': 'devnet எக்ஸ்ப்ளோரரில் பரிவர்த்தனையைத் திற',
  'pay.verifiedNote':
    'கையொப்பமிட்ட விலைக்கு எதிராக சர்வர் சரிபார்த்தது. சோதனை நெட்வொர்க், உண்மையான பணம் இல்லை.',
  'pay.exceptionTitle': 'இந்தப் பணம் ஒரு விதிவிலக்கு, பணம் அல்ல',
  'pay.overdueTitle': 'இந்தப் பில்லின் தவணை கடந்துவிட்டது',
  'pay.overdueBody': 'இந்த பில்லின் ரெஃபரன்ஸுக்கு இன்னும் பணம் வரவில்லை.',
  'pay.payFromWallet': 'வாலெட்டில் இருந்து செலுத்துங்கள்',
  'pay.quotePending': 'நேரடி விலை கிடைத்ததும் பே பட்டன் தோன்றும்.',
  'pay.checkDevnet': 'devnet-ல் பணத்தைச் சரிபார்',
  'pay.checking': 'devnet-ஐச் சரிபார்க்கிறது…',
  'pay.lockNote':
    'பில் செலுத்தப்பட்டதா என்பதை இந்தப் பக்கம் முடிவு செய்யாது. சர்வர் devnet-ஐயும் கையொப்பமிட்ட விலையையும் சரிபார்க்கிறது.',

  'quote.payWith': 'எதில் செலுத்துவது',
  'quote.tokenHint': 'SOL என்பது இயல்பான நாணயம்; test USDC டாலர் போன்ற சோதனை டோக்கன். இரண்டும் devnet-க்கு மட்டும்.',
  'quote.testUsdc': 'சோதனை USDC',
  'quote.sol': 'SOL',
  'quote.loadingAria': 'விலையை ஏற்றுகிறது',
  'quote.errorTitle': 'நேரடி விலையை ஏற்ற முடியவில்லை',
  'quote.offlineTitle': 'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள்',
  'quote.rateLimitedTitle': 'CoinGecko விலை வரம்பு எட்டப்பட்டது',
  'quote.keyTitle': 'நேரடி விலைகள் கிடைக்கவில்லை',
  'quote.offlineBody': 'தற்போதைய விலைக்கு மீண்டும் இணையுங்கள். விலை இல்லாமல் தொகை காட்டப்படாது.',
  'quote.keyHint':
    'சர்வருக்கு COINGECKO_API_KEY ரகசியமாக சரியான CoinGecko Analyst கீ தேவை. விலைகள் யூகிக்கப்படுவதில்லை.',
  'quote.retryAfter': '{seconds} வினாடிகளில் மீண்டும் முயற்சிக்கவும்.',
  'quote.forLabel': 'இதற்கு',
  'quote.quoted': '{time} அன்று ஒப்பிடப்பட்டது',
  'quote.rateLocked': '{time} வரை விலை பூட்டப்பட்டது',
  'quote.rateExpired': 'விலை காலாவதியானது',
  'quote.expiredTitle': 'இந்த விலை காலாவதியானது',
  'quote.expiredUnpaid':
    'விலை இரண்டு நிமிடங்களுக்கு மட்டுமே செல்லுபடி. இப்போது செலுத்த புதிய விலையைப் பெறுங்கள்; ஏற்கனவே நடந்த பணத்தின் சரிபார்ப்பு இந்த விலையையே வைத்திருக்கும்.',
  'quote.expiredKept':
    'பணம் இந்த எண்களையே வைத்திருக்கிறது, எனவே சரிபார்ப்பு செலுத்திய தொகைக்கு எதிராகவே நடக்கும்.',
  'quote.refresh': 'புதுப்பி',
  'quote.useFresh': 'புதிய விலையைப் பயன்படுத்து',
  'quote.refreshRate': 'விலையைப் புதுப்பி',
  'quote.keptTitle': 'இந்தப் பணத்திற்கான விலை வைக்கப்பட்டுள்ளது',
  'quote.keptBody':
    'இந்தப் பில் ஒப்பிடப்பட்ட எண்கள் இவை. ஒவ்வொரு பிந்தைய சரிபார்ப்பும் devnet-ஐ இந்தக் கையொப்பமிட்ட தொகையுடன் ஒப்பிடும், எனவே விலை மாறினாலும் சரியான பணம் குறைவானதாக மாறாது.',
  'quote.signingMissingTitle': 'பணம் வாங்கும் அமைப்பு தயாரில்லை',
  'quote.signingMissingBody':
    'இந்த டிப்ளாய்மென்ட்டில் கையொப்ப ரகசியம் இல்லை, எனவே பணத்திற்குப் பின் தொகையைச் சரிபார்க்க முடியாது. பணம் வாங்கும் முன் BILL_SIGNING_SECRET-ஐ ஹோஸ்டிங் அமைப்புகளில் environment variable-ஆகச் சேர்க்கவும்.',
  'quote.pegBreachedTitle': 'சோதனை USDC $1-லிருந்து {percent}% விலகியுள்ளது',
  'quote.pegBreachedBody':
    'இதன் விலை $1 பெக்கிற்கு எதிராக ${price}; 1% காவலுக்கு வெளியே. இந்த விலையின் டாலர் மதிப்பை தோராயமாகக் கருதுங்கள்.',
  'quote.pegWithin': 'USDC பெக் ${price} · 1%-க்குள்',
  'quote.cachedRate': '60 வினாடி கேஷிலிருந்து விலை',
  'quote.freshRate': 'CoinGecko-விலிருந்து புதிதாக',
  'quote.dataAt': 'தரவு {time}',
  'quote.offlineNote': 'ஆஃப்லைன். இணைப்பு திரும்பியதும் விலை புதுப்பிக்கப்படும்.',

  'payWallet.connectFirst': 'முதலில் வாலெட்டை இணைக்கவும்.',
  'payWallet.wrongNetwork': 'உங்கள் வாலெட் தவறான நெட்வொர்க்கில் உள்ளது. Solana devnet-க்கு மாற்றி மீண்டும் இணைக்கவும்.',
  'payWallet.insufficientFunds': 'இந்தப் பணத்திற்கும் நெட்வொர்க் கட்டணத்திற்கும் உங்கள் வாலெட்டில் போதுமான test SOL இல்லை. இலவச devnet SOL பெற்று மீண்டும் முயற்சிக்கவும்.',
  'payWallet.signatureDeclined': 'வாலெட் கையொப்பத்தை மறுத்தது. வாலெட்டில் பரிமாற்றத்தை அனுமதிக்கவும் அல்லது தயாரானதும் மீண்டும் முயற்சிக்கவும்.',
  'payWallet.rpcUnavailable': 'Solana devnet-ஐ அணுக முடியவில்லை. இணைப்பைச் சரிபார்த்து சிறிது நேரத்தில் மீண்டும் முயற்சிக்கவும்.',
  'payWallet.needQuote': 'பணத்திற்கு சர்வரின் கையொப்பமிட்ட விலை தேவை.',
  'payWallet.quoteExpired': 'இந்த விலை காலாவதியானது. செலுத்தும் முன் விலையைப் புதுப்பிக்கவும்.',
  'payWallet.signing': 'உங்கள் வாலெட்டில் உறுதிப்படுத்துங்கள்…',
  'payWallet.waiting': 'devnet உறுதிப்படுத்தலுக்குக் காத்திருக்கிறது…',
  'payWallet.pay': '{amount} {token} செலுத்து',
  'payWallet.connectHint': 'இந்தச் சாதனத்திலிருந்து செலுத்த மேலே devnet வாலெட்டை இணைக்கவும்.',
  'payWallet.signHint': 'கையொப்பமிடும் முன் வாலெட் தொகையைக் காட்டும். devnet மட்டும்.',
  'payWallet.checking': 'பில்லின் ரெஃபரன்ஸுக்கு devnet-ஐச் சரிபார்க்கிறது…',
  'payWallet.noPaymentYet':
    'இன்னும் devnet பணம் வரவில்லை. நீங்கள் இப்போது செலுத்தியிருந்தால், சிறிது நேரத்தில் மீண்டும் சரிபார்க்கவும்.',
  'payWallet.checkAgain': 'பணத்தை மீண்டும் சரிபார்',
  'payWallet.verified': 'devnet-ல் சரிபார்க்கப்பட்டது',
  'payWallet.viewTx': 'devnet-ல் பரிவர்த்தனையைப் பார்',
  'payWallet.walletFailed':
    'வாலெட் பரிமாற்றத்தை முடிக்கவில்லை. எதுவும் செலுத்தப்பட்டதாகக் குறிக்கப்படவில்லை.',
  'payWallet.checkFailed': 'பணச் சரிபார்ப்பு தோல்வியடைந்தது.',

  'qr.failed': 'QR வரைய முடியவில்லை. வாலெட் பட்டனைப் பயன்படுத்துங்கள்.',
  'qr.drawing': 'QR வரைகிறது…',
  'qr.alt': 'பில் {number}க்கு {amount} {token} செலுத்தும் Solana Pay QR',
  'qr.caption':
    'எந்த Solana Pay வாலெட்டிலும் ஸ்கேன் செய்யுங்கள். இது இந்த பில்லின் ரெஃபரன்ஸுக்கு {amount} {token} செலுத்தும்.',

  'pay.devnetHelpTitle': 'devnet-ல் எப்படி செலுத்துவது',
  'pay.devnetHelpInstall': 'Phantom அல்லது Solflare நிறுவி, இங்கே இணைக்கவும் அல்லது QR-ஐ ஸ்கேன் செய்யவும்.',
  'pay.devnetHelpNetwork': 'வாலெட் நெட்வொர்க்கை Solana devnet-க்கு மாற்றவும்.',
  'pay.devnetHelpFaucet': 'Solana faucet-ல் இலவச test SOL பெறவும்.',
  'pay.devnetHelpPay': 'SOL அல்லது test USDC-ஐத் தேர்ந்தெடுத்து, தொகையைப் பார்த்து, பரிமாற்றத்தை அனுமதிக்கவும்.',

  'settings.eyebrow': 'அமைப்புகள்',
  'settings.title': 'மொழி, பேக்கப் மற்றும் பற்றி',
  'settings.subtitle': 'இந்தப் பக்கத்தில் உள்ள எல்லாம் உங்கள் சாதனத்தில் இருக்கும். நிர்வகிக்க கணக்கு இல்லை.',
  'settings.appTitle': 'ஆப்',
  'settings.languageTitle': 'மொழி',
  'settings.languageBody':
    'English மற்றும் தமிழ் இடையே மாறுங்கள். தேர்வு இந்தச் சாதனத்தில் நினைவில் இருக்கும், எல்லாத் திரைகளுக்கும் பொருந்தும்.',
  'settings.backupTitle': 'பேக்கப் மற்றும் மீட்டமைப்பு',
  'settings.backupBody':
    'பில்கள் இந்த உலாவியில் மட்டுமே இருக்கும். தளத் தரவை அழிக்கும் முன் JSON கோப்பை ஏற்றுமதி செய்து, வேறு சாதனத்தில் இறக்குமதி செய்யுங்கள். மாதிரிகள் சேர்க்கப்படுவதில்லை.',
  'settings.export': 'பில்களை JSON ஆக ஏற்றுமதி',
  'settings.import': 'பேக்கப்பை இறக்குமதி',
  'settings.importLabel': 'Rupee Invoice பேக்கப்பை இறக்குமதி',
  'settings.billCount': 'இந்தச் சாதனத்தில் {count} பில்',
  'settings.billCountPlural': 'இந்தச் சாதனத்தில் {count} பில்கள்',
  'settings.exported': '{count} பில் ஏற்றுமதி செய்யப்பட்டது.',
  'settings.exportedPlural': '{count} பில்கள் ஏற்றுமதி செய்யப்பட்டன.',
  'settings.exportBlocked': 'உலாவி பதிவிறக்கத்தைத் தடுத்தது. பதிவிறக்கங்களை அனுமதித்து மீண்டும் முயற்சிக்கவும்.',
  'settings.importNoValid': 'அந்தக் கோப்பில் செல்லுபடியாகும் பில்கள் இல்லை.',
  'settings.backupInvalidJson': 'அந்தக் கோப்பு செல்லுபடியாகும் JSON அல்ல.',
  'settings.backupForeign': 'அந்தக் கோப்பு Rupee Invoice காப்புப்பிரதி அல்ல.',
  'settings.backupVersion': 'அந்தக் காப்புப்பிரதி பொருந்தாத பதிப்பில் உருவாக்கப்பட்டது.',
  'settings.backupNoBills': 'காப்புப்பிரதியில் பில்களின் பட்டியல் இல்லை.',
  'settings.importFailed': 'பில்களை இந்த உலாவியில் எழுத முடியவில்லை.',
  'settings.importIncomplete': '{count} பில் சேமிக்கப்பட்டது; மீதமுள்ளவற்றை உலாவி ஏற்கவில்லை.',
  'settings.imported': '{count} பில் இறக்குமதி செய்யப்பட்டது',
  'settings.importedPlural': '{count} பில்கள் இறக்குமதி செய்யப்பட்டன',
  'settings.skipped': ', {count} செல்லாத வரி தவிர்க்கப்பட்டது',
  'settings.skippedPlural': ', {count} செல்லாத வரிகள் தவிர்க்கப்பட்டன',
  'settings.aboutTitle': 'Rupee Invoice பற்றி',
  'settings.aboutBody':
    'இந்தியாவின் மாணவ ஃப்ரீலான்ஸர்களுக்கான ரூபாய் முதன்மை பில். உங்கள் வாடிக்கையாளர் சோலானா devnet-ல் செலுத்துவார்; பில் Paid ஆகக் காட்டும் முன் சர்வர் பரிமாற்றத்தைச் சரிபார்க்கும்.',
  'settings.version': 'பதிப்பு',
  'settings.versionValue': '0.1.0 · devnet மட்டும்',
  'settings.storage': 'சேமிப்பு',
  'settings.storageValue': 'இந்த உலாவியில் மட்டும்',
  'settings.noSeed':
    'சீட் ஃப்ரேஸ் அல்லது தனிப்பட்ட கீயை நாங்கள் கேட்க மாட்டோம்; எந்த ரகசியமும் உலாவியை அடையாது.',
  'settings.notEncrypted': 'பில்கள் குறியாக்கம் செய்யப்படவில்லை: பில் இணைப்பு உள்ள யாரும் படிக்கலாம்.',
  'settings.explorer': 'devnet எக்ஸ்ப்ளோரர்',
  'settings.testBanner':
    'Rupee Invoice சோதனை USDC உடன் சோலானா devnet-ல் இயங்குகிறது. இது நிதி ஆலோசனை அல்ல; இந்த ஆப்பில் உண்மையான பணம் செல்லாது.',

  'tokenCheck.eyebrow': 'படிக்க மட்டும்',
  'tokenCheck.title': 'டோக்கன் சரிபார்ப்பு',
  'tokenCheck.subtitle':
    'எந்த mainnet சோலானா டோக்கன் மிண்ட்டை வேண்டுமானாலும் ஒட்டி, Rupee Invoice அதை ஏற்குமா, எந்த விதி முடிவு செய்தது என்பதைப் பாருங்கள்.',
  'tokenCheck.readOnlyTitle': 'இந்தப் பக்கம் பணத்தை உருவாக்க முடியாது',
  'tokenCheck.readOnlyBody':
    'டோக்கன் சரிபார்ப்பு CoinGecko தரவை மட்டும் படிக்கிறது. எதையும் கையொப்பமிடவோ, விலை கூறவோ, தீர்க்கவோ செய்யாது.',
  'tokenCheck.formLabel': 'சோலானா mainnet மிண்ட்',
  'tokenCheck.formHint':
    'டோக்கனின் 32 பைட் base58 மிண்ட்; பூல் அல்லது வாலெட் அல்ல. உதாரணம்: USDC மிண்ட், EPjFWdd5…ZwyTDt1v.',
  'tokenCheck.check': 'டோக்கனைச் சரிபார்',
  'tokenCheck.checking': 'CoinGecko-ஐச் சரிபார்க்கிறது…',
  'tokenCheck.loading': 'CoinGecko-விலிருந்து விலையையும் முதன்மை பூலையும் படிக்கிறது…',
  'tokenCheck.errorUnavailable': 'நேரடி டோக்கன் தரவு கிடைக்கவில்லை',
  'tokenCheck.errorRateLimited': 'CoinGecko விலை வரம்பு எட்டப்பட்டது',
  'tokenCheck.errorNotFound': 'அந்த மிண்ட்டுக்கு சோலானா டோக்கன் இல்லை',
  'tokenCheck.errorNetwork': 'சர்வரை அணுக முடியவில்லை',
  'tokenCheck.errorInvalid': 'அந்த மிண்ட்டைச் சரிபார்க்க முடியாது',
  'tokenCheck.errorGeneric': 'டோக்கன் சரிபார்ப்பு தோல்வியடைந்தது',
  'tokenCheck.reported': 'CoinGecko தெரிவித்தவை',
  'tokenCheck.price': 'விலை',
  'tokenCheck.topPoolReserve': 'முதன்மை பூல் இருப்பு',
  'tokenCheck.topPool': 'முதன்மை பூல்',
  'tokenCheck.dex': 'DEX: {dex}',
  'tokenCheck.volume': 'பூல் அளவு, 24 மணி',
  'tokenCheck.reserveAll': 'எல்லா பூல்களிலும் இருப்பு',
  'tokenCheck.decimals': 'தசமங்கள்',
  'tokenCheck.mint': 'மிண்ட்',
  'tokenCheck.openExplorer': 'சோலானா எக்ஸ்ப்ளோரரில் மிண்ட்டைத் திற',
  'tokenCheck.rulePrice': 'CoinGecko USD விலையைத் தெரிவிக்கிறது',
  'tokenCheck.ruleFloor': 'முதன்மை பூலில் குறைந்தது {floor} உள்ளது',
  'tokenCheck.checked': '{time} அன்று சரிபார்க்கப்பட்டது · {source}',
  'tokenCheck.cached': '60 வினாடி கேஷிலிருந்து',
  'tokenCheck.fresh': 'CoinGecko-விலிருந்து புதிதாக',
  'tokenCheck.acceptedTitle': 'டோக்கன் விதியால் ஏற்கப்பட்டது',
  'tokenCheck.rejectedTitle': 'டோக்கன் விதியால் நிராகரிக்கப்பட்டது',
  'tokenCheck.reasonNoPrice':
    'இந்த மிண்ட்டுக்கு CoinGecko பயன்படுத்தக்கூடிய USD விலையைத் தெரிவிக்கவில்லை, எனவே டோக்கன் நிராகரிக்கப்படுகிறது.',
  'tokenCheck.reasonNoPool':
    'இந்த மிண்ட்டுக்கு இருப்புள்ள செயலில் உள்ள சோலானா பூலை CoinGecko தெரிவிக்கவில்லை, எனவே டோக்கன் நிராகரிக்கப்படுகிறது.',
  'tokenCheck.reasonThin':
    'முதன்மை பூலில் {reserve} மட்டுமே உள்ளது, இது {floor} வரம்பிற்குக் கீழ், எனவே டோக்கன் நிராகரிக்கப்படுகிறது.',
  'tokenCheck.reasonAccepted':
    'முதன்மை பூலில் {reserve} உள்ளது, இது {floor} வரம்பிற்கு மேல், மேலும் CoinGecko நேரடி USD விலையைத் தெரிவிக்கிறது.',
  'tokenCheck.notReported': 'தெரிவிக்கப்படவில்லை',
  'tokenCheck.noReserve': 'இருப்பு தெரிவிக்கப்படவில்லை',
  'tokenCheck.noPool': 'செயலில் உள்ள பூல் இல்லை',
  'tokenCheck.noSymbol': 'சின்னம் இல்லை',
  'tokenCheck.unnamed': 'பெயரிடப்படாத டோக்கன்',
  'tokenCheck.ruleTitle': 'ஏற்பு விதி',
  'tokenCheck.rule1Label': 'முதன்மை பூல் பணப்புழக்க வரம்பு',
  'tokenCheck.rule2Value': 'இருக்க வேண்டும்',
  'tokenCheck.retryIn': '{seconds} வினாடிகளில் மீண்டும் முயலுங்கள்.',
  'tokenCheck.rule1Body':
    'மிண்ட்டின் அதிக பணப்புழக்கமுள்ள சோலானா பூலில் குறைந்தது 50,000 USD இருப்பு இருக்க வேண்டும். அதற்குக் கீழே டோக்கன் நிராகரிக்கப்படும்.',
  'tokenCheck.rule2Label': 'விலையும் பணப்புழக்கமும் கட்டாயம்',
  'tokenCheck.rule2Body':
    'CoinGecko விலை, பூல் அல்லது இருப்பு எதையும் தெரிவிக்கவில்லை என்றால், யூகிக்காமல் டோக்கன் நிராகரிக்கப்படும்.',
  'tokenCheck.rule3Label': 'ஸ்டேபிள்காயின் பெக் காவல்',
  'tokenCheck.rule3Body':
    'பணப் பக்கத்தில் ஒரு ஸ்டேபிள்காயின் $1-ன் 1%-க்குள் இருந்தால் மட்டுமே டாலராகக் கணக்கிடப்படும். இந்தச் சரிபார்ப்பு தான் பார்க்கும் விலையைத் தெரிவிக்கும்; அதை $1 ஆக மாற்றாது.',
  'tokenCheck.emptyMint': 'முதலில் ஒரு சோலானா மிண்ட் முகவரியை ஒட்டுங்கள்.',
  'tokenCheck.keyHint':
    'சர்வருக்கு COINGECKO_API_KEY ரகசியமாக ஒரு செல்லுபடியாகும் CoinGecko விசை தேவை. டோக்கன் தரவு ஊகிக்கப்படுவதில்லை.',
  'tokenCheck.noPaymentTitle': 'Token Check புதிய பண டோக்கனைச் சேர்ப்பதில்லை',
  'tokenCheck.noPaymentBody':
    'பில்கள் இன்னும் SOL அல்லது devnet சோதனை USDC-ல் மட்டுமே ஒப்பிடப்படுகின்றன, செலுத்தப்படுகின்றன. இங்கு ஏற்கப்பட்ட மிண்ட் பணப்புழக்க விதி எப்படி மதிப்பிடுகிறது என்பதைக் காட்டுகிறது; அது பில் செலுத்தும் வழியாகாது, இந்தப் பக்கம் நிதி ஆலோசனையும் அல்ல.',
  'tokenCheck.footer': 'சோதனை நெட்வொர்க், உண்மையான பணம் இல்லை.',

  'receipt.testBanner': 'ரசீதுகள் devnet பரிவர்த்தனைகளை மட்டும் காட்டும்.',
  'receipt.eyebrow': 'ரசீது',
  'receipt.paidTitle': '{number} · devnet-ல் செலுத்தப்பட்டது',
  'receipt.paymentEyebrow': 'பணம்',
  'receipt.forBill': '{amount} பில்லிற்கு',
  'receipt.paid': 'செலுத்தப்பட்டது',
  'receipt.rateUsed': 'பயன்படுத்திய விலை',
  'receipt.rateTaken': 'விலை எடுக்கப்பட்டது',
  'receipt.confirmed': 'உறுதிசெய்யப்பட்டது',
  'receipt.verified': 'சரிபார்க்கப்பட்டது',
  'receipt.onDevnet': 'devnet-ல்',
  'receipt.rateMissing': 'விலை பதிவில்லை',
  'receipt.transaction': 'பரிவர்த்தனை',
  'receipt.openTx': 'devnet எக்ஸ்ப்ளோரரில் பரிவர்த்தனையைத் திற',
  'receipt.verifiedNote':
    'இந்த பில்லின் ரெஃபரன்ஸுக்கு சர்வர் devnet-ஐப் படித்து, பெறுநர், டோக்கன், தொகை ஆகியவற்றைக் கையொப்பமிட்ட விலையுடன் பொருத்தியது. சோதனை நெட்வொர்க், உண்மையான பணம் இல்லை.',
  'receipt.noTitle': 'இந்தப் பில்லிற்கு சரிபார்க்கப்பட்ட ரசீது இல்லை',
  'receipt.noBody':
    'சர்வர் devnet-ல் சரிபார்த்த பணத்திலிருந்து மட்டுமே ரசீது உருவாகும்: பெறுநர், டோக்கன் மிண்ட், தொகை, வெற்றிகரமான பரிவர்த்தனை. அதுவரை எதுவும் காட்டப்படாது.',
  'receipt.notVerifiedYet': 'இந்த பில்லின் ரெஃபரன்ஸுக்கு சர்வர் இன்னும் பணத்தைச் சரிபார்க்கவில்லை.',
  'receipt.billLine': '{number} · {amount}',
  'receipt.deviceLocalTitle': 'ரசீதுகள் சாதனத்திற்கே உரியவை',
  'receipt.deviceLocalBody':
    'Rupee Invoice பில்களை இந்த உலாவியில் வைத்திருக்கிறது, எனவே பில்லை வைத்திருக்கும் சாதனத்தில் மட்டுமே ரசீது படிக்கலாம்.',
  'receipt.openDashboard': 'டாஷ்போர்டைத் திற',

  'notFound.title': 'இந்தப் பக்கம் இல்லை',
  'notFound.body':
    'இணைப்பைச் சரிபார்க்கவும், அல்லது டாஷ்போர்டிலிருந்து மீண்டும் தொடங்கவும். பில் இணைப்புகள் Rupee Invoice-ஆல் உருவாக்கப்படுகின்றன.',
  'notFound.action': 'டாஷ்போர்டுக்குச் செல்',

  'value.eyebrow': 'செலுத்தியதிலிருந்து மதிப்பு',
  'value.then': 'செலுத்தியபோது',
  'value.now': 'இப்போது',
  'value.change': 'மாற்றம்',
  'value.cannot': 'சரிபார்க்க முடியவில்லை',
  'value.cannotBody':
    'CoinGecko விலை வரலாறு இப்போது கிடைக்கவில்லை, எனவே செலுத்தியதிலிருந்து ஏற்பட்ட மாற்றத்தைக் காட்ட முடியாது.',
  'value.sparklineAria': 'ஏழு நாள் {asset} விலை ரூபாயில்',
  'value.infoOnly': 'தகவல் மட்டும், ஆலோசனை அல்ல',
  'value.loading': 'CoinGecko விலை வரலாற்றைப் படிக்கிறது…',

  'vol.title': 'நிலையற்ற தன்மைக் காப்பு',
  'vol.moved': 'கடந்த 24 மணி நேரத்தில் SOL {change} நகர்ந்தது.',
  'vol.week': '7 நாட்களில் அது {change} நகர்ந்தது.',
  'vol.suggest':
    'இது ஒரு நாளில் 5%-க்கு மேல். சோதனை USDC-யில் பில் எழுதினால் இந்த ஏற்ற இறக்கம் உங்கள் வாடிக்கையாளருக்கு இருக்காது.',
  'vol.calm':
    '5% தினசரி வரம்பிற்குள் உள்ளது, எனவே ரூபாய் தொகை நிலையாக உள்ளது.',
  'vol.unavailable': 'விலை வரலாறு கிடைக்கவில்லை, எனவே நிலையற்ற தன்மை அளவீடு காட்டப்படவில்லை.',
  'vol.loading': 'SOL விலை வரலாற்றைப் படிக்கிறது…',
  'vol.buffer': 'விலை இடையகம்',
  'vol.bufferHint':
    'விருப்பத்தேர்வு, 0 முதல் 3% வரை. இது பில்லில் கையொப்பமிடப்பட்டு மேற்கோள் தொகையுடன் சேர்க்கப்படும், எனவே வாடிக்கையாளர் செலுத்தும் முன் சிறிய விலை மாற்றம் ஈடுசெய்யப்படும்.',
  'vol.bufferPercent': '{percent}%',
  'vol.bufferValue': 'தற்போதைய விகிதத்தில் {amount} சேர்க்கப்படும்',

  'pay.billAmount': 'பில் தொகை',
  'pay.bufferLine': 'விலை இடையகம் ({percent})',
  'pay.payTotal': 'செலுத்த வேண்டிய மொத்தம்',
  'receipt.bufferLine': 'விலை இடையகம் ({percent})',
  'receipt.quotedTotal': 'மேற்கோள் மொத்தம்',
  'receipt.valueTitle': 'செலுத்தியதிலிருந்து மதிப்பு',
};

export type MessageKey = keyof typeof en;
export type Lang = 'en' | 'ta';
export type Vars = Record<string, string | number>;

const dictionaries: Record<Lang, Record<MessageKey, string>> = { en, ta };
const STORAGE_KEY = 'rupee-invoice.lang';

function readStoredLang(): Lang {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'ta') return stored;
  } catch {
    // Storage can be blocked; English is the safe default.
  }
  return 'en';
}

export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  const template = dictionaries[lang][key] ?? en[key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

interface LangValue {
  lang: Lang;
  locale: string;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Vars) => string;
}

const LangContext = createContext<LangValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStoredLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice still applies to this visit.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LangValue>(
    () => ({
      lang,
      locale: lang === 'ta' ? 'ta-IN' : 'en-IN',
      setLang,
      t: (key, vars) => translate(lang, key, vars),
    }),
    [lang, setLang],
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useT(): LangValue {
  const value = useContext(LangContext);
  if (!value) throw new Error('useT must be used inside LangProvider');
  return value;
}

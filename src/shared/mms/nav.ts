import {
  UserPlus, Users, Undo2, ShieldAlert, Smartphone, PackagePlus, Tags,
  Clock, RotateCcw, UploadCloud, FileStack, ServerCog, History,
  MonitorSmartphone, MonitorX, QrCode, Ban, RefreshCcw, ScanLine, Landmark,
  Speaker, Radio, Percent, FileWarning, Megaphone, Link2, Eye, CornerUpLeft,
  ReceiptText, Receipt, CircleSlash, ListChecks, XCircle, UserRoundPlus,
  UserRoundSearch, Hourglass, Scale, FileX, Activity, AlertTriangle, BarChart3,
  HandCoins, Timer, CheckCircle2, ClipboardList, Store, Layers, Terminal,
  CreditCard, Volume2, BadgePercent, Gift, Repeat, SquareX, BadgeCheck,
  Building2, MonitorCheck, Wallet, Home,
  Inbox, FileSearch, FileX2, ServerCrash, SearchCheck, ListTodo, BadgeDollarSign, MessageSquareWarning,
  Network, Gauge, MapPin, UserCog, KeyRound, Calculator, Gavel, Settings2, PlusCircle, List, FileQuestion, FolderSearch, CircleDollarSign,
} from 'lucide-react'
import { isEntitled, type Entitlement } from './permissions'
import type { LucideIcon } from 'lucide-react'

export type Tile = { key: string; label: string; icon: LucideIcon }
export type Group = {
  key: string
  title: string
  short: string
  icon: LucideIcon
  module: ModuleKey
  inferred?: boolean
  /** Entitlement that must be on for the group to appear. */
  perm?: Entitlement
  tiles: Tile[]
}

export type ModuleKey =
  | 'merchant' | 'app-merchants' | 'bulk' | 'terminal' | 'qr' | 'soundbox'
  | 'mdr' | 'discount' | 'refund' | 'void' | 'sales-rep' | 'clearing' | 'monitoring' | 'recovery'
  | 'admin' | 'dispute'
  | CheckerModuleKey

export type CheckerModuleKey =
  | 'c-merchant' | 'c-app-merchants' | 'c-bulk' | 'c-terminal' | 'c-qr' | 'c-soundbox' | 'c-mdr' | 'c-discount' | 'c-refund'
  | 'c-void' | 'c-sales-rep' | 'c-clearing' | 'c-recovery' | 'c-admin' | 'c-dispute'

export type Role = 'maker' | 'checker' | 'admin'
export const CHECKER_HOME = 'checker-home'
export const ADMIN_HOME = 'admin-home'
/** Each role's own dashboard screen. */
export const HOME_OF: Record<Role, string> = { maker: 'home', checker: CHECKER_HOME, admin: ADMIN_HOME }
export const isHomeScreen = (s: string) => s === 'home' || s === CHECKER_HOME || s === ADMIN_HOME

export const HomeIcon = Home

export const GROUPS: Group[] = [
  {
    key: 'merchant', title: 'Merchant Management', short: 'Merchants', icon: Store, module: 'merchant',
    tiles: [
      { key: 'add-merchant', label: 'Add Merchant', icon: UserPlus },
      { key: 'view-merchants', label: 'View Merchants', icon: Users },
      { key: 'returned-merchants', label: 'Returned Merchants', icon: Undo2 },
      { key: 'verification-failed', label: 'Merchant Verification Failed', icon: ShieldAlert },
      { key: 'mpos-devices', label: 'MPOS Devices', icon: Smartphone },
      { key: 'mpos-inventory', label: 'MPOS Inventory Import', icon: PackagePlus },
      { key: 'mpos-tagging', label: 'MPOS Tagging Import', icon: Tags },
    ],
  },
  {
    key: 'app-merchants', title: 'App Merchants', short: 'App Merchants', icon: Building2, module: 'app-merchants',
    tiles: [
      { key: 'maker-pending', label: 'Maker Pending', icon: Clock },
      { key: 'maker-returned-pending', label: 'Maker Returned Pending', icon: RotateCcw },
    ],
  },
  {
    key: 'bulk', title: 'Bulk Operations', short: 'Bulk Ops', icon: Layers, module: 'bulk',
    tiles: [
      { key: 'bulk-onboarding', label: 'Bulk Merchant Onboarding', icon: UploadCloud },
      { key: 'uploaded-files', label: 'Uploaded Merchant Files', icon: FileStack },
      { key: 'bulk-terminal', label: 'Bulk Terminal Addition', icon: ServerCog },
      { key: 'bulk-terminal-history', label: 'Bulk Terminal File History', icon: History },
    ],
  },
  {
    key: 'terminal', title: 'Terminal Management', short: 'Terminals', icon: Terminal, module: 'terminal',
    tiles: [
      { key: 'add-view-terminal', label: 'Add/View Terminal', icon: MonitorSmartphone },
      { key: 'returned-terminals', label: 'Returned Terminals', icon: MonitorX },
    ],
  },
  {
    key: 'qr', title: 'QR Operations', short: 'QR Ops', icon: QrCode, module: 'qr',
    tiles: [
      { key: 'p2m-txns', label: 'P2M Txns', icon: CreditCard },
      { key: 'p2m-rejected', label: 'P2M Rejected Txns', icon: Ban },
      { key: 'p2m-rej-returned', label: 'P2M Rej. Returned Txns', icon: RefreshCcw },
      { key: 'generate-qr', label: 'Generate QR', icon: ScanLine },
      { key: 'manual-settlements', label: 'Manual Settlements', icon: Landmark },
    ],
  },
  {
    key: 'soundbox', title: 'Soundbox Management', short: 'Soundbox', icon: Volume2, module: 'soundbox',
    tiles: [
      { key: 'soundbox-inventory', label: 'Soundbox Inventory', icon: Speaker },
      { key: 'soundbox-devices', label: 'Soundbox Devices', icon: Radio },
    ],
  },
  {
    key: 'mdr', title: 'MDR Management', short: 'MDR', icon: BadgePercent, module: 'mdr',
    tiles: [
      { key: 'mdr-profile', label: 'MDR Profile', icon: Percent },
      { key: 'returned-mdr', label: 'Returned MDR', icon: FileWarning },
    ],
  },
  {
    key: 'discount', title: 'Discount Management', short: 'Discounts', icon: Gift, module: 'discount',
    tiles: [
      { key: 'create-campaign', label: 'Create Campaign', icon: Megaphone },
      { key: 'campaign-tagging', label: 'Merchant Campaign Tagging', icon: Link2 },
      { key: 'view-campaign', label: 'View Campaign', icon: Eye },
      { key: 'campaign-returned', label: 'Campaign Returned', icon: CornerUpLeft },
    ],
  },
  {
    key: 'refund', title: 'Refund & Shortcharge', short: 'Refunds', icon: Repeat, module: 'refund',
    tiles: [
      { key: 'refund', label: 'Refund/Shortcharge', icon: ReceiptText },
      { key: 'refund-returned', label: 'Refund/Shortcharge Returned', icon: Receipt },
    ],
  },
  {
    key: 'void', title: 'Void Transaction', short: 'Void Txn', icon: SquareX, module: 'void',
    tiles: [
      { key: 'initiate-void', label: 'Initiate Void Transaction', icon: CircleSlash },
      { key: 'view-void', label: 'View Void Transaction', icon: ListChecks },
      { key: 'rejected-void', label: 'Rejected Void Transaction', icon: XCircle },
    ],
  },
  {
    key: 'sales-rep', title: 'Sales Representative', short: 'Sales Rep', icon: BadgeCheck, module: 'sales-rep',
    tiles: [
      { key: 'add-representative', label: 'Add Representative', icon: UserRoundPlus },
      { key: 'representative-pending', label: 'Representative Pending', icon: Hourglass },
      { key: 'view-representative', label: 'View Representative', icon: UserRoundSearch },
    ],
  },
  {
    key: 'clearing', title: 'Manual Clearing', short: 'Clearing', icon: Scale, module: 'clearing',
    tiles: [
      { key: 'initiate-clearing', label: 'Initiate Clearing', icon: Scale },
      { key: 'returned-clearing', label: 'Returned Clearing', icon: FileX },
    ],
  },
  {
    key: 'monitoring', title: 'Transaction Monitoring', short: 'Monitoring', icon: MonitorCheck, module: 'monitoring',
    tiles: [
      { key: 'pos-trans-status', label: 'POS Trans Status View', icon: Activity },
      { key: 'rejected-pos', label: 'Rejected POS Transactions', icon: AlertTriangle },
      { key: 'transaction-summary', label: 'Transaction Summary', icon: BarChart3 },
    ],
  },
  {
    key: 'recovery', title: 'Recovery', short: 'Recovery', icon: Wallet, module: 'recovery',
    tiles: [
      { key: 'initiate-recovery', label: 'Initiate Recovery', icon: HandCoins },
      { key: 'pending-recoveries', label: 'Pending Recoveries', icon: Timer },
      { key: 'completed-recoveries', label: 'Completed Recoveries', icon: CheckCircle2 },
      { key: 'recovery-audit', label: 'Recovery Audit', icon: ClipboardList },
    ],
  },
]

/** Admin portal: master-data and dispute modules. The Admin creates, updates and resubmits; the Checker decides. */
export const ADMIN_GROUPS: Group[] = [
  ...adminGroup('aggregator', 'Aggregator Management', 'Aggregators', Network, ['Add Aggregator', 'View Aggregators', 'Returned Aggregators']),
  ...adminGroup('limit', 'Limit Management', 'Limits', Gauge, ['Add Merchant Limit', 'Merchant Limits', 'Returned Limits']),
  ...adminGroup('city', 'City/Region Management', 'City/Region', MapPin, ['Add City/Region', 'View Cities/Regions', 'Returned Cities/Regions']),
  ...adminGroup('user', 'User Management', 'Users', UserCog, ['Add User', 'View Users', 'Returned Users']),
  ...adminGroup('role', 'Role Management', 'Roles', KeyRound, ['Add Role', 'View Roles', 'Returned Roles']),
  ...adminGroup('bin', 'BIN Management', 'BINs', CreditCard, ['Create BIN', 'View BINs', 'Returned BINs']),
  ...adminGroup('tax', 'Sales Tax Rate Management', 'Sales Tax', Calculator, ['Create Sales Tax Rate', 'View Sales Tax Rates', 'Returned Sales Tax Rates']),
  {
    key: 'dispute', title: 'POS Dispute Management', short: 'Disputes', icon: Gavel, module: 'dispute', perm: 'dispute',
    tiles: [
      { key: 'dispute-search', label: 'Transaction Search', icon: FolderSearch },
      { key: 'dispute-inquiries', label: 'Inquiries', icon: FileQuestion },
      { key: 'dispute-retrievals', label: 'Retrievals', icon: FileSearch },
      { key: 'dispute-disputed', label: 'Disputed', icon: Gavel },
      { key: 'dispute-returned', label: 'Returned Disputes', icon: CornerUpLeft },
      { key: 'dispute-refunded', label: 'Refunded', icon: CircleDollarSign },
      { key: 'dispute-resolved', label: 'Resolved', icon: CheckCircle2 },
    ],
  },
]

/** Checker dashboard, in the order of the Checker screenshot guide (pages 1–2). */
export const CHECKER_GROUPS: Group[] = [
  {
    key: 'c-merchant', title: 'Merchant Management', short: 'Merchants', icon: Store, module: 'c-merchant',
    tiles: [
      { key: 'checker-pending', label: 'Checker Pending', icon: Inbox },
      { key: 'checker-returned', label: 'Checker Returned', icon: Undo2 },
      { key: 'pay-pending', label: 'Pay Pending', icon: BadgeDollarSign },
    ],
  },
  {
    key: 'c-app-merchants', title: 'App Merchants', short: 'App Merchants', icon: Building2, module: 'c-app-merchants',
    tiles: [
      { key: 'returned-app-merchants', label: 'Returned App Merchants', icon: RotateCcw },
      { key: 'checker-app-pending', label: 'Checker App Pending', icon: Clock },
    ],
  },
  {
    key: 'c-bulk', title: 'Bulk Operations', short: 'Bulk Ops', icon: Layers, module: 'c-bulk',
    tiles: [
      { key: 'review-merchant-files', label: 'Review Merchant Files', icon: FileSearch },
      { key: 'rejected-merchant-files', label: 'Rejected Merchant Files', icon: FileX2 },
      { key: 'bulk-terminal-pending', label: 'Bulk Terminal Pending', icon: ServerCrash },
    ],
  },
  {
    key: 'c-terminal', title: 'Terminal Management', short: 'Terminals', icon: Terminal, module: 'c-terminal',
    tiles: [{ key: 'checker-review-terminal', label: 'Checker Review Terminal', icon: SearchCheck }],
  },
  {
    key: 'c-qr', title: 'QR Operations', short: 'QR Ops', icon: QrCode, module: 'c-qr',
    tiles: [{ key: 'checker-p2m-rejected', label: 'P2M Rejected Txns', icon: Ban }],
  },
  {
    key: 'c-soundbox', title: 'Soundbox Management', short: 'Soundbox', icon: Volume2, module: 'c-soundbox',
    tiles: [{ key: 'soundbox-pending', label: 'Soundbox Devices Pending', icon: Radio }],
  },
  {
    key: 'c-mdr', title: 'MDR Management', short: 'MDR', icon: BadgePercent, module: 'c-mdr',
    tiles: [{ key: 'mdr-inbox', label: 'MDR Profile Inbox', icon: ListTodo }],
  },
  {
    key: 'c-discount', title: 'Discount Management', short: 'Discounts', icon: Gift, module: 'c-discount',
    tiles: [{ key: 'campaign-pending', label: 'Campaign Pending', icon: Megaphone }],
  },
  {
    key: 'c-refund', title: 'Refund & Shortcharge', short: 'Refunds', icon: Repeat, module: 'c-refund',
    tiles: [{ key: 'refund-pending', label: 'Refund/ShortCharge Pending', icon: MessageSquareWarning }],
  },
  {
    key: 'c-void', title: 'Void Transaction', short: 'Void Txn', icon: SquareX, module: 'c-void',
    tiles: [{ key: 'void-pending', label: 'Void Pending', icon: CircleSlash }],
  },
  {
    key: 'c-sales-rep', title: 'Sales Representative', short: 'Sales Rep', icon: BadgeCheck, module: 'c-sales-rep',
    tiles: [{ key: 'rep-checker-pending', label: 'Representative Checker Pending', icon: Hourglass }],
  },
  {
    key: 'c-clearing', title: 'Manual Clearing', short: 'Clearing', icon: Scale, module: 'c-clearing',
    tiles: [{ key: 'clearing-pending', label: 'Clearing Pending', icon: Scale }],
  },
  {
    key: 'c-recovery', title: 'Recovery', short: 'Recovery', icon: Wallet, module: 'c-recovery',
    tiles: [
      { key: 'recovery-pending', label: 'Recovery Pending', icon: Timer },
      { key: 'checker-recovery-audit', label: 'Recovery Audit', icon: ClipboardList },
    ],
  },
  {
    key: 'c-admin', title: 'Administration', short: 'Admin', icon: Settings2, module: 'c-admin',
    tiles: [
      { key: 'aggregator-checker', label: 'Aggregator Checker Pending', icon: Network },
      { key: 'limit-checker', label: 'Limit Checker Pending', icon: Gauge },
      { key: 'city-checker', label: 'City/Region Checker Review', icon: MapPin },
      { key: 'user-checker', label: 'User Checker Pending', icon: UserCog },
      { key: 'role-checker', label: 'Role Checker Pending', icon: KeyRound },
      { key: 'bin-checker', label: 'BIN Checker Pending', icon: CreditCard },
      { key: 'tax-checker', label: 'Sales Tax Checker Pending', icon: Calculator },
    ].filter((t) => isEntitled(t.key.split('-')[0] as Entitlement)),
  },
  {
    key: 'c-dispute', title: 'POS Dispute Management', short: 'Disputes', icon: Gavel, module: 'c-dispute', perm: 'dispute',
    tiles: [{ key: 'dispute-checker', label: 'Dispute Checker Pending', icon: Gavel }],
  },
]

export const ALL_GROUPS: Group[] = [...GROUPS, ...ADMIN_GROUPS, ...CHECKER_GROUPS]

export function groupsFor(role: Role): Group[] {
  return (role === 'checker' ? CHECKER_GROUPS : role === 'admin' ? [...GROUPS, ...ADMIN_GROUPS] : GROUPS).filter((g) => isEntitled(g.perm))
}

const has = (groups: Group[], screen: string) => groups.some((g) => g.tiles.some((t) => t.key === screen))

/** Which role a screen belongs to. home is the Maker's, checker-home the Checker's, admin-home the Admin's. */
export function roleOf(screen: string): Role {
  if (screen === CHECKER_HOME) return 'checker'
  if (screen === ADMIN_HOME) return 'admin'
  if (has(CHECKER_GROUPS, screen)) return 'checker'
  if (has(ADMIN_GROUPS, screen)) return 'admin'
  return 'maker'
}

/** Route guard: may this role open this screen? Unknown screens are refused. */
export function canOpen(role: Role, screen: string): boolean {
  if (isHomeScreen(screen)) return screen === HOME_OF[role]
  const hit = findTile(screen)
  return !!hit && (roleOf(screen) === role || (role === 'admin' && roleOf(screen) === 'maker')) && isEntitled(hit.group.perm)
}

export function findTile(screen: string): { group: Group; tile: Tile } | undefined {
  for (const group of ALL_GROUPS) {
    const tile = group.tiles.find((t) => t.key === screen)
    if (tile) return { group, tile }
  }
  return undefined
}

export function screensOf(module: ModuleKey | ModuleKey[]): string[] {
  const mods = Array.isArray(module) ? module : [module]
  return ALL_GROUPS.filter((g) => mods.includes(g.module)).flatMap((g) => g.tiles.map((t) => t.key))
}

function adminGroup(e: Entitlement, title: string, short: string, icon: LucideIcon, labels: [string, string, string]): Group[] {
  return [{
    key: e, title, short, icon, module: 'admin', perm: e,
    tiles: [
      { key: `${e}-add`, label: labels[0], icon: PlusCircle },
      { key: `${e}-view`, label: labels[1], icon: List },
      { key: `${e}-returned`, label: labels[2], icon: Undo2 },
    ],
  }]
}

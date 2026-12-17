/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Texts of `reports`: en-US. The keys live under `reports.` (e.g. `t('reports.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const en = {
  title: 'Reports',
  tabs: {
    sales: 'Sales',
    units: 'Stores',
    services: 'Services',
    pets: 'Pets served',
    catalog: 'Catalog',
    top: 'Best sellers',
    stock: 'Stock',
    referrals: 'Referrals',
    basket: 'Bought together',
  },
  retry: 'Try again',
  loading: 'Loading the report…',
  thousands: '{value}K',
  moneyThousands: 'R${value}K',
  count: {
    sales: '{count, plural, one {# sale} other {# sales}}',
    pets: '{count, plural, one {# pet} other {# pets}}',
    referrals: '{count, plural, one {# referral} other {# referrals}}',
    owners: '{count, plural, one {# owner} other {# owners}}',
    people: '{count, plural, one {# person} other {# people}}',
  },
  captions: {
    catalog: 'Sales by category and product in the period (the top 8 sellers in each category).',
    top: 'The 5 highest-revenue products in each top-level category (up to 8, those that sold the most in the period); beside each category, how many customers bought in it.',
    stock: 'Value tied up in stock (quantity × cost) by category.',
    pets: 'Pets served in the period by species and breed.',
  },
  referralsSummary: '{links} among {nodes}; the graph shows the {shown} in the largest networks',
  sales: {
    byUnit: 'Sales by store',
    byUnitAria: 'Sales by store in the period: {total}',
    methods: 'Payment methods',
    methodsAria: 'Sales by payment method',
    sellers: 'Sellers',
    metric: 'Metric',
    revenue: 'Revenue',
    count: 'No. of sales',
    sellersAria: 'Seller ranking',
  },
  units: {
    customers: 'Registered owners',
    revenueInPeriod: 'Revenue in the period',
    mapError: 'The map did not load: {error}',
    owners: '{count} owners',
    noUnit: '{name}: no store',
    higher: 'higher',
    lower: 'lower',
    map: 'Map by state',
    mapMetric: 'Map metric',
    revenue: 'Revenue',
    ownersColumn: 'Owners',
    loadingMap: 'Loading the map…',
    mapAria: '{metric} by state',
    legend: '{metric}. States without a store are gray. Boundaries: IBGE.',
    states: 'States',
    state: 'State',
  },
  tree: {
    name: 'Name',
    value: 'Value',
    share: 'Share',
    open: 'Expand {name}',
    icicle: 'Icicle of {name}',
    petsHint: 'Click a sector to zoom in; click the center to go back.',
    treemapHint: 'Click an area to drill down; the path below goes back.',
    icicleHint: 'Click a block to zoom in; click the top band to go back.',
    detail: 'Detail',
  },
  services: {
    revenue: 'Revenue: category → service → size',
    revenueAria: 'Service revenue: {total}',
    weekly: 'Appointments per week',
    weeklyAria: 'Appointments per week and category',
  },
  referrals: {
    node: '{name}: {count} referrals',
    who: 'Who referred whom',
    graphAria: 'Referral graph: {summary}',
    top: 'Top referrers',
  },
  basket: {
    together: '{name}: {count} sales together',
    withCenter: 'Bought together with: {name}',
    hint: 'Click a product to put it in the center.',
    aria: 'Products bought together with {name}',
  },
} satisfies Shape<typeof pt>;

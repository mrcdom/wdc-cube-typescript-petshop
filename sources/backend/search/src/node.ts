/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `petshop-backend-search/node`: the search side over Elasticsearch (`@elastic/elasticsearch`, Node's modules). Apart
 * from the main entry, so the browser builds never reach the client.
 */
export { elasticSearch, indexAlias, indexVersion, physicalIndex, type ElasticSearchOptions } from './elastic_search';

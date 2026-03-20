import * as users from './usersQueries'
import * as session from './sessionQueries'
import * as project from './projectQueries'
import * as layer from './layerQueries'
import * as group from './groupQueries'

export const queries = {
    users,
    session,
    project,
    layer,
    group,
} as const
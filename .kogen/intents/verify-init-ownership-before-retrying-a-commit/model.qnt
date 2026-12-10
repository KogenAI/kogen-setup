module model {
  var recorded: bool
  var pathsMatch: bool
  var contentsMatch: bool
  var committed: bool
  var authorized: bool
  var refused: bool

  action init = all {
    recorded' = false, pathsMatch' = false, contentsMatch' = false,
    committed' = false, authorized' = false, refused' = false,
  }
  action failedInit = all {
    not(committed), recorded' = true, pathsMatch' = true, contentsMatch' = true,
    committed' = false, authorized' = false, refused' = false,
  }
  action editContents = all {
    not(committed), recorded' = recorded, pathsMatch' = pathsMatch, contentsMatch' = false,
    committed' = false, authorized' = false, refused' = false,
  }
  action editPaths = all {
    not(committed), recorded' = recorded, pathsMatch' = false, contentsMatch' = contentsMatch,
    committed' = false, authorized' = false, refused' = false,
  }
  action retry = all {
    not(committed),
    recorded' = recorded, pathsMatch' = pathsMatch, contentsMatch' = contentsMatch,
    committed' = (recorded and pathsMatch and contentsMatch),
    authorized' = (recorded and pathsMatch and contentsMatch),
    refused' = not(recorded and pathsMatch and contentsMatch),
  }
  action hold = all {
    recorded' = recorded, pathsMatch' = pathsMatch, contentsMatch' = contentsMatch,
    committed' = committed, authorized' = authorized, refused' = refused,
  }
  action step = any { failedInit, editContents, editPaths, retry, hold }
  val OwnedOnly = committed implies (authorized and recorded and pathsMatch and contentsMatch)
  val RefusalDoesNotCommit = refused implies not(committed)
}

/* The Lattice Wake: runs the speed scan off the main thread, one speed at a time */
importScripts('model.js', 'scan.js');
onmessage = function (e) {
  var p = e.data.p, speeds = e.data.speeds;
  for (var i = 0; i < speeds.length; i++) postMessage({ i: i, r: LatticeScan.measure(p, speeds[i]) });
  postMessage({ done: true });
};

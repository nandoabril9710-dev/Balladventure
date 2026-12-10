/* Append to a temporary test copy of index.html after the game scripts. */
(() => {
  const must = (value, explanation) => { if (!value) throw Error(explanation); };
  const results = [];
  try {
    for (const configuration of [['touch',''],['tilt','calibrating'],['tilt','tracking'],['tilt','stale']]) {
      document.body.dataset.control = configuration[0];
      document.body.dataset.motion = configuration[1];
      must(!document.getElementById('stick'), 'fixed joystick is present');
      // A DOM layout and forced cache refresh simulates the ResizeObserver callback.
      isoLayoutDirty = true;
      for (let i=0; i<levels.length; i++) {
        reset(i,true);
        draw(i);
        const scene = isoCache.get(level);
        const bounds = scene.layout;
        const tol = bounds.d * 2;
        must(canvas.width === bounds.width && canvas.height === bounds.height, 'canvas/viewport mismatch');
        must(Math.max(canvas.width, canvas.height) <= 1450, 'canvas budget exceeded');
        if(scene.big){
          const [u,v]=scene.pr(p.x,p.y,p.z);
          must(Math.abs(u+camera.x-bounds.width/2)<tol,'campaign player horizontally centered');
          must(v+camera.y>=bounds.top&&v+camera.y<=bounds.bottom,'campaign player between controls');
          must(scene.terrain.width<3200&&scene.terrain.height<2600,'campaign terrain raster budget');
          continue;
        }
        for (const tile of scene.cells) {
          const {x,y}=tile;
          for (const [dx,dy,dz] of [[0,0,0],[0,1,-.31],[1,0,-.31],[1,1,-.31],[.5,.5,.72]]) {
            const [u,v]=scene.pr(x+dx,y+dy,dz);
            must(u > 0 && u < bounds.width, 'horizontal board clipping');
            must(v >= bounds.top-tol && v <= bounds.bottom+tol, 'board hidden behind a HUD ('+i+', '+configuration+')');
          }
        }
      }
      results.push(configuration.filter(Boolean).join('/'));
    }
    document.body.dataset.camera = 'pass '+results.join(' ');
  } catch (error) {
    document.body.dataset.camera = 'fail '+error.message;
  }
})();

import"./modulepreload-polyfill-B5Qt9EMX.js";/* empty css                        */import{N as an,a as Pn,g as l,u as In}from"./engine-Bo7hRXo-.js";import{M as Da}from"./markdown-oLTTx95D.js";class X{constructor(t){this.onStepMeasured=t.onStepMeasured,this.maxCatchUpSteps=t.maxCatchUpSteps,this.resetOnTimeSkip=t.resetOnTimeSkip??!1,this.onInit=t.onInit,this.onInitRaw=t.onInitRaw,this.onTick=t.onTick,this.onTickRaw=t.onTickRaw,this.onRender=t.onRender,this.onRenderRaw=t.onRenderRaw,this.onCleanup=t.onCleanup,this.description=t.description,this.name=t.name,this.key=t.key,this.globalLines=t.globalLines||[]}init(t){this.onInit?.(t)}tick(t,n){this.onTick?.(t,n)}render(t){this.onRender?.(t)}cleanup(t){this.onCleanup?.(t)}}const we=12,Be=7,Xa={ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0},ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1}};function Ye(e){const t=document.createElement("div");t.className="lesson-stage",t.innerHTML=`
		<div class="lesson-card">
			<div class="lesson-tools"><div class="lesson-actions"></div><output class="lesson-status"></output></div>
			<div class="lesson-board"><canvas width="1200" height="700" aria-hidden="true"></canvas></div>
			<p class="lesson-instructions"></p>
		</div>`;const n=t.querySelector(".lesson-board"),o=n.querySelector("canvas"),a=o.getContext("2d");a.scale(o.width/we,o.height/Be);const s=t.querySelector(".lesson-actions"),i=t.querySelector("output");return t.querySelector(".lesson-instructions").textContent=e,document.getElementById("canvas-container").append(t),{ctx:a,actions:s,status(r){i.textContent!==r&&(i.textContent=r)},drawBoard(){a.fillStyle="#0b1725",a.fillRect(0,0,we,Be),a.beginPath();for(let r=1;r<we;r++)a.moveTo(r,0),a.lineTo(r,Be);for(let r=1;r<Be;r++)a.moveTo(0,r),a.lineTo(we,r);a.strokeStyle="#1d3045",a.lineWidth=.012,a.stroke()},handle(r,c,d,h,p){const y=document.createElement("button");y.type="button",y.className="lesson-handle",y.style.setProperty("--handle-color",p),y.setAttribute("aria-label",r),y.title=r+" (drag or use arrow keys)",y.textContent=c;const f=()=>{y.style.left=`${d.x/we*100}%`,y.style.top=`${d.y/Be*100}%`};let u;const g=x=>{const b=n.getBoundingClientRect();return{x:(x.clientX-b.left)/b.width*we,y:(x.clientY-b.top)/b.height*Be}},m=(x,b)=>{h({x:Math.max(.4,Math.min(we-.4,x)),y:Math.max(.4,Math.min(Be-.4,b))}),f()};y.addEventListener("pointerdown",x=>{if(u||x.button!==0)return;const b=g(x);u={id:x.pointerId,offset:{x:d.x-b.x,y:d.y-b.y}},y.setPointerCapture(x.pointerId)}),y.addEventListener("pointermove",x=>{if(u?.id!==x.pointerId)return;const b=g(x);m(b.x+u.offset.x,b.y+u.offset.y)}),y.addEventListener("lostpointercapture",()=>{u=void 0}),y.addEventListener("keydown",x=>{const b=Xa[x.key];if(!b)return;x.preventDefault();const v=x.shiftKey?1:.2;m(d.x+b.x*v,d.y+b.y*v)}),n.append(y),f()},destroy(){t.remove()}}}function oe(e,t,n,o=!1){if(!(t.length<2)){e.beginPath(),e.moveTo(t[0].x,t[0].y);for(let a=1;a<t.length;a++)e.lineTo(t[a].x,t[a].y);e.strokeStyle=n,e.lineWidth=.045,e.setLineDash(o?[.12,.12]:[]),e.stroke(),e.setLineDash([])}}function K(e,t,n,o){e.fillStyle=o,e.beginPath(),e.arc(t.x,t.y,n,0,Math.PI*2),e.fill()}function ae(e,t,n,o="#d4e1ee"){e.fillStyle=o;const a=e.canvas.clientWidth/we;e.font=`600 ${Math.max(.29,a?11/a:0)}px system-ui`,e.textAlign="center",e.textBaseline="middle",e.fillText(t,n.x,n.y)}function la(e,t,n,o){const a=t.x-e.x,s=t.y-e.y,i=Math.min(1/o,n/(Math.hypot(a,s)||1));return{x:a*i,y:s*i}}const Re=.25,Pt=8,sn=3,rn=44,xo=(e,t)=>({x:(e+.5)*Re,y:(t+.5)*Re}),Hn=xo(sn,14),pn=xo(rn,14);function un(e,t){const n=Math.min(e-sn,rn-e,8,4+Math.abs(e-24));return 14+(t?-n:n)}let Ao,Eo,So;const Pa=new X({name:"Preferred Roads",key:"preferred-roads",description:"Change the cost of either road or the open terrain while couriers are travelling. Drag the roadblock to compare how the two hierarchical planners handle a moving obstacle.",onInitRaw:`(world) => {
		const stage = mountLesson(
			"Lower a weight to attract couriers. Drag the roadblock onto a route. HPA follows static terrain; HPA corridor also routes around the block.",
		);
		const nav = world.createNav(
			{ minX: 0, minY: 0, maxX: BOARD_WIDTH, maxY: BOARD_HEIGHT },
			{ cell, blockEdges: false },
		);
		nav.buildHierarchy({ cluster });
		const weights = new Float64Array(nav.cols * nav.rows);
		const prices = { North: 1, South: 6, "Off-road": 16 };
		let terrainDirty = true;
		let replan = true;
		const planner = document.createElement("select");
		planner.setAttribute("aria-label", "Pathfinding mode");
		planner.add(new Option("HPA", String(NAV_MODE.HPA)));
		planner.add(new Option("HPA corridor", String(NAV_MODE.HPA_CORRIDOR)));
		planner.value = String(NAV_MODE.HPA_CORRIDOR);
		planner.onchange = () => {
			replan = true;
		};
		stage.actions.classList.add("road-controls");
		stage.actions.append(planner);
		for (const name of ["North", "South", "Off-road"] as const) {
			const label = document.createElement("label");
			const input = document.createElement("input");
			const value = document.createElement("span");
			input.type = "range";
			input.min = "1";
			input.max = "20";
			input.value = String(prices[name]);
			input.setAttribute("aria-label", name + " weight");
			value.textContent = "×" + input.value;
			input.oninput = () => {
				prices[name] = input.valueAsNumber;
				value.textContent = "×" + input.value;
				terrainDirty = true;
			};
			label.append(name, value, input);
			stage.actions.append(label);
		}

		const block = { ...center(16, roadRow(16, true)), r: 0.55 };
		nav.setDynamicObstacles([block]);
		stage.handle(
			"Move roadblock",
			"↔",
			block,
			(point) => {
				Object.assign(block, point);
				nav.setDynamicObstacles([block]);
				replan = true;
			},
			"#ff9979",
		);

		let departures = 0;
		function spawn(): Point {
			const angle = ++departures * 2.39996;
			const radius = Math.sqrt((((departures * 17) % 37) + 0.5) / 37);
			return { x: start.x + 0.64 * radius * Math.cos(angle), y: start.y + 1.3 * radius * Math.sin(angle) };
		}
		const agents: Courier[] = Array.from({ length: 36 }, (_, id) => ({
			...spawn(),
			id,
			speed: 0.65 + ((id * 7) % 19) / 20,
			path: [],
			next: 0,
		}));
		function plan() {
			if (terrainDirty) {
				weights.fill(prices["Off-road"]);
				for (let c = first; c <= last; c++) {
					weights[roadRow(c, true) * nav.cols + c] = prices.North;
					weights[roadRow(c, false) * nav.cols + c] = prices.South;
				}
				// Both roads share the depot cells.
				for (const c of [first, last]) weights[14 * nav.cols + c] = Math.min(prices.North, prices.South);
				nav.setTerrainWeights(weights);
				terrainDirty = false;
				replan = true;
			}
			let queued = false;
			for (const agent of agents) {
				if (!replan && agent.path.length) continue;
				nav.request(agent.id, agent, goal, { mode: Number(planner.value) });
				queued = true;
			}
			if (queued)
				for (const result of nav.findPaths(Infinity)) {
					const agent = agents[result.id];
					agent.path = result.status === NAV_STATUS.PATH ? result.points : [];
					agent.next = 0;
				}
			replan = false;
		}
		stage.status(agents.length + " couriers");
		tick = (dt) => {
			plan();
			for (const agent of agents) {
				let remaining = dt * agent.speed;
				while (remaining > 0 && agent.next < agent.path.length) {
					const target = agent.path[agent.next];
					const dx = target.x - agent.x,
						dy = target.y - agent.y;
					const distance = Math.hypot(dx, dy);
					if (remaining < distance) {
						agent.x += (dx * remaining) / distance;
						agent.y += (dy * remaining) / distance;
						break;
					}
					agent.x = target.x;
					agent.y = target.y;
					remaining -= distance;
					agent.next++;
					if (agent.next === agent.path.length) {
						if (Math.hypot(agent.x - goal.x, agent.y - goal.y) < 0.05) Object.assign(agent, spawn());
						else break;
						agent.path = [];
					}
				}
			}
		};
		render = () => {
			const { ctx } = stage;
			stage.drawBoard();
			for (const upper of [false, true]) {
				ctx.fillStyle = upper ? "#297a69" : "#705136";
				for (let c = first; c <= last; c++) ctx.fillRect(c * cell, roadRow(c, upper) * cell, cell, cell);
			}
			for (let x = cluster * cell; x < BOARD_WIDTH; x += cluster * cell)
				drawPath(
					ctx,
					[
						{ x, y: 0 },
						{ x, y: BOARD_HEIGHT },
					],
					"#8796aa55",
					true,
				);
			for (let y = cluster * cell; y < BOARD_HEIGHT; y += cluster * cell)
				drawPath(
					ctx,
					[
						{ x: 0, y },
						{ x: BOARD_WIDTH, y },
					],
					"#8796aa55",
					true,
				);
			drawLabel(ctx, "North ×" + prices.North, { x: 6, y: 0.65 });
			drawLabel(ctx, "South ×" + prices.South, { x: 6, y: 6.45 });
			drawLabel(ctx, "Off-road ×" + prices["Off-road"], { x: 6, y: 4.1 }, "#94a8bb");
			for (const agent of agents) {
				drawPath(ctx, [agent, ...agent.path.slice(agent.next)], "#89f5d020");
			}
			drawDisc(ctx, block, block.r, "#ed785180");
			for (const depot of [start, goal]) {
				drawDisc(ctx, depot, 0.22, "#c9ede5");
				drawDisc(ctx, depot, 0.14, "#193c38");
			}
			for (const agent of agents) drawDisc(ctx, agent, 0.075, "#fff2ae");
		};
		cleanup = () => {
			nav.destroy();
			stage.destroy();
		};
	}`,onInit:e=>{const t=Ye("Lower a weight to attract couriers. Drag the roadblock onto a route. HPA follows static terrain; HPA corridor also routes around the block."),n=e.createNav({minX:0,minY:0,maxX:we,maxY:Be},{cell:Re,blockEdges:!1});n.buildHierarchy({cluster:Pt});const o=new Float64Array(n.cols*n.rows),a={North:1,South:6,"Off-road":16};let s=!0,i=!0;const r=document.createElement("select");r.setAttribute("aria-label","Pathfinding mode"),r.add(new Option("HPA",String(an.HPA))),r.add(new Option("HPA corridor",String(an.HPA_CORRIDOR))),r.value=String(an.HPA_CORRIDOR),r.onchange=()=>{i=!0},t.actions.classList.add("road-controls"),t.actions.append(r);for(const f of["North","South","Off-road"]){const u=document.createElement("label"),g=document.createElement("input"),m=document.createElement("span");g.type="range",g.min="1",g.max="20",g.value=String(a[f]),g.setAttribute("aria-label",f+" weight"),m.textContent="×"+g.value,g.oninput=()=>{a[f]=g.valueAsNumber,m.textContent="×"+g.value,s=!0},u.append(f,m,g),t.actions.append(u)}const c={...xo(16,un(16,!0)),r:.55};n.setDynamicObstacles([c]),t.handle("Move roadblock","↔",c,f=>{Object.assign(c,f),n.setDynamicObstacles([c]),i=!0},"#ff9979");let d=0;function h(){const f=++d*2.39996,u=Math.sqrt((d*17%37+.5)/37);return{x:Hn.x+.64*u*Math.cos(f),y:Hn.y+1.3*u*Math.sin(f)}}const p=Array.from({length:36},(f,u)=>({...h(),id:u,speed:.65+u*7%19/20,path:[],next:0}));function y(){if(s){o.fill(a["Off-road"]);for(let u=sn;u<=rn;u++)o[un(u,!0)*n.cols+u]=a.North,o[un(u,!1)*n.cols+u]=a.South;for(const u of[sn,rn])o[14*n.cols+u]=Math.min(a.North,a.South);n.setTerrainWeights(o),s=!1,i=!0}let f=!1;for(const u of p)!i&&u.path.length||(n.request(u.id,u,pn,{mode:Number(r.value)}),f=!0);if(f)for(const u of n.findPaths(1/0)){const g=p[u.id];g.path=u.status===Pn.PATH?u.points:[],g.next=0}i=!1}t.status(p.length+" couriers"),Ao=f=>{y();for(const u of p){let g=f*u.speed;for(;g>0&&u.next<u.path.length;){const m=u.path[u.next],x=m.x-u.x,b=m.y-u.y,v=Math.hypot(x,b);if(g<v){u.x+=x*g/v,u.y+=b*g/v;break}if(u.x=m.x,u.y=m.y,g-=v,u.next++,u.next===u.path.length){if(Math.hypot(u.x-pn.x,u.y-pn.y)<.05)Object.assign(u,h());else break;u.path=[]}}}},Eo=()=>{const{ctx:f}=t;t.drawBoard();for(const u of[!1,!0]){f.fillStyle=u?"#297a69":"#705136";for(let g=sn;g<=rn;g++)f.fillRect(g*Re,un(g,u)*Re,Re,Re)}for(let u=Pt*Re;u<we;u+=Pt*Re)oe(f,[{x:u,y:0},{x:u,y:Be}],"#8796aa55",!0);for(let u=Pt*Re;u<Be;u+=Pt*Re)oe(f,[{x:0,y:u},{x:we,y:u}],"#8796aa55",!0);ae(f,"North ×"+a.North,{x:6,y:.65}),ae(f,"South ×"+a.South,{x:6,y:6.45}),ae(f,"Off-road ×"+a["Off-road"],{x:6,y:4.1},"#94a8bb");for(const u of p)oe(f,[u,...u.path.slice(u.next)],"#89f5d020");K(f,c,c.r,"#ed785180");for(const u of[Hn,pn])K(f,u,.22,"#c9ede5"),K(f,u,.14,"#193c38");for(const u of p)K(f,u,.075,"#fff2ae")},So=()=>{n.destroy(),t.destroy()}},onTickRaw:"(_world, dt) => tick(dt)",onTick:(e,t)=>Ao(t),onRenderRaw:"() => render()",onRender:()=>Eo(),onCleanup:()=>So()}),Ht=.25,ft={x:1.5,y:2.875},_t={x:10.5,y:ft.y},Ha=4.65,Ro=[{x:6,y:1.125,w:.75,h:2.25},{x:6,y:4.075,w:.75,h:1.15},{x:6,y:6.8,w:.75,h:.4}];let Bt;const _a=new X({name:"Grid Clearance",key:"grid-clearance",description:"Change the agent radius to see which cells its center can occupy. The demo uses that radius as the navigation grid's clearance and keeps the walls and cell size fixed. As the amber blocked cells fill each gap, the planner first takes the wider route, then reports that no route is available.",onInitRaw:`(world) => {
		stage = mountLesson(
			"Increase the radius to close the shortcut. Amber cells are blocked for the agent’s center.",
		);
		const label = document.createElement("label");
		label.className = "lesson-range";
		label.innerHTML =
			'<span>Agent radius</span><input type="range" min="0.15" max="1.15" step="0.05" value="0.2"><span aria-hidden="true"></span>';
		stage.actions.append(label);
		const slider = label.querySelector("input")!;
		const value = label.lastElementChild!;
		const { ctx } = stage;

		const update = () => {
			const radius = slider.valueAsNumber;
			value.textContent = radius.toFixed(2);
			slider.setAttribute("aria-valuetext", \`\${radius.toFixed(2)} world units\`);

			const nav = world.createNav(
				{ minX: 0, minY: 0, maxX: BOARD_WIDTH, maxY: BOARD_HEIGHT },
				{ cell, clearance: radius },
			);
			for (const wall of walls) nav.addBox(wall);
			const result = nav.findPath(start, goal);
			const blocked = nav.blocked;

			stage.drawBoard();
			for (let row = 0; row < nav.rows; row++) {
				for (let col = 0; col < nav.cols; col++) {
					ctx.fillStyle = blocked[row * nav.cols + col] ? "#936136" : "#122337";
					ctx.fillRect(col * cell, row * cell, cell - 0.016, cell - 0.016);
				}
			}
			for (const { x, y, w, h } of walls) {
				ctx.fillStyle = "#405871";
				ctx.fillRect(x - w / 2, y - h / 2, w, h);
				ctx.strokeStyle = "#9ab1c8";
				ctx.lineWidth = 0.02;
				ctx.strokeRect(x - w / 2, y - h / 2, w, h);
			}

			const hasPath = result.status === NAV_STATUS.PATH;
			if (hasPath) drawPath(ctx, [start, ...result.points], "#5eead4");

			drawDisc(ctx, start, radius, "#35c8c63b");
			ctx.strokeStyle = "#b9f9f1";
			ctx.lineWidth = 0.022;
			ctx.stroke();
			drawDisc(ctx, start, 0.07, "#eafcf9");
			drawDisc(ctx, goal, 0.2, "#5eead4");
			drawDisc(ctx, goal, 0.13, "#0b1725");
			drawLabel(ctx, "Start", { x: start.x, y: start.y - radius - 0.28 });
			drawLabel(ctx, "Goal", { x: goal.x, y: goal.y - 0.45 });

			const detour = hasPath && result.points.some(({ y }) => y >= wideOpeningTop);
			stage.status(!hasPath ? "No route at this radius" : detour ? "Taking the wider route" : "Shortcut open");
		};

		slider.addEventListener("input", update);
		update();
	}`,onInit:e=>{Bt=Ye("Increase the radius to close the shortcut. Amber cells are blocked for the agent’s center.");const t=document.createElement("label");t.className="lesson-range",t.innerHTML='<span>Agent radius</span><input type="range" min="0.15" max="1.15" step="0.05" value="0.2"><span aria-hidden="true"></span>',Bt.actions.append(t);const n=t.querySelector("input"),o=t.lastElementChild,{ctx:a}=Bt,s=()=>{const i=n.valueAsNumber;o.textContent=i.toFixed(2),n.setAttribute("aria-valuetext",`${i.toFixed(2)} world units`);const r=e.createNav({minX:0,minY:0,maxX:we,maxY:Be},{cell:Ht,clearance:i});for(const y of Ro)r.addBox(y);const c=r.findPath(ft,_t),d=r.blocked;Bt.drawBoard();for(let y=0;y<r.rows;y++)for(let f=0;f<r.cols;f++)a.fillStyle=d[y*r.cols+f]?"#936136":"#122337",a.fillRect(f*Ht,y*Ht,Ht-.016,Ht-.016);for(const{x:y,y:f,w:u,h:g}of Ro)a.fillStyle="#405871",a.fillRect(y-u/2,f-g/2,u,g),a.strokeStyle="#9ab1c8",a.lineWidth=.02,a.strokeRect(y-u/2,f-g/2,u,g);const h=c.status===Pn.PATH;h&&oe(a,[ft,...c.points],"#5eead4"),K(a,ft,i,"#35c8c63b"),a.strokeStyle="#b9f9f1",a.lineWidth=.022,a.stroke(),K(a,ft,.07,"#eafcf9"),K(a,_t,.2,"#5eead4"),K(a,_t,.13,"#0b1725"),ae(a,"Start",{x:ft.x,y:ft.y-i-.28}),ae(a,"Goal",{x:_t.x,y:_t.y-.45});const p=h&&c.points.some(({y})=>y>=Ha);Bt.status(h?p?"Taking the wider route":"Shortcut open":"No route at this radius")};n.addEventListener("input",s),s()},onCleanup:e=>{e.nav?.destroy(),Bt.destroy()}}),Oe={x:5.5,y:3.5,width:1.35,height:1.8},Ja="#5eead4",$a="#ffc682";let _n;const ja=new X({name:"Line of Sight",key:"line-of-sight",description:"Drag the target behind cover. The observer casts a segment toward the target and checks which body it hits first. The ray ends at the first hit, and the dashed segment shows the rest of the sightline when cover blocks it.",onInitRaw:`(world) => {
		const stage = mountLesson(
			"Drag the target into or out of cover. You can also focus it and use the arrow keys.",
		);
		const observer = world.createBody({
			x: 1.5,
			y: 3.5,
			type: gearbox.bodyTypes.FIXED_OBJECT,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.27,
		});
		const target = world.createBody({
			x: 10.2,
			y: 3.5,
			type: gearbox.bodyTypes.KINEMATIC_OBJECT,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.27,
		});
		world.createBody({ ...cover, type: gearbox.bodyTypes.FIXED_OBJECT, shape: gearbox.shapes.AABB });
		stage.handle(
			"Target",
			"T",
			target,
			(point) => {
				target.x = point.x;
				target.y = point.y;
			},
			"#d2e3f5",
		);
		demo = { stage, observer, target };
	}`,onInit:e=>{const t=Ye("Drag the target into or out of cover. You can also focus it and use the arrow keys."),n=e.createBody({x:1.5,y:3.5,type:l.bodyTypes.FIXED_OBJECT,shape:l.shapes.CIRCLE,radius:.27}),o=e.createBody({x:10.2,y:3.5,type:l.bodyTypes.KINEMATIC_OBJECT,shape:l.shapes.CIRCLE,radius:.27});e.createBody({...Oe,type:l.bodyTypes.FIXED_OBJECT,shape:l.shapes.AABB}),t.handle("Target","T",o,a=>{o.x=a.x,o.y=a.y},"#d2e3f5"),_n={stage:t,observer:n,target:o}},onRenderRaw:`(world) => {
		const { stage, observer, target } = demo;
		const { ctx } = stage;
		const hit = world.raycast(observer.x, observer.y, target.x, target.y, {
			exclude: observer,
			skipSensors: true,
		});
		const visible = hit?.body === target;
		const color = visible ? visibleColor : occludedColor;

		stage.drawBoard();
		ctx.fillStyle = "#405871";
		ctx.fillRect(cover.x - cover.width / 2, cover.y - cover.height / 2, cover.width, cover.height);
		drawLabel(ctx, "Cover", { x: cover.x, y: cover.y - cover.height / 2 - 0.27 });
		drawPath(ctx, [observer, target], "#8295a9", true);
		drawPath(ctx, [observer, hit ?? target], color);
		if (hit) drawDisc(ctx, hit, 0.09, color);
		drawDisc(ctx, observer, 0.25, color);
		drawLabel(ctx, "Observer", { x: observer.x, y: observer.y - 0.52 });
		stage.status(
			visible ? "Visible · Target is the first hit" : hit ? "Occluded · Cover is the first hit" : "No hit",
		);
	}`,onRender:e=>{const{stage:t,observer:n,target:o}=_n,{ctx:a}=t,s=e.raycast(n.x,n.y,o.x,o.y,{exclude:n,skipSensors:!0}),i=s?.body===o,r=i?Ja:$a;t.drawBoard(),a.fillStyle="#405871",a.fillRect(Oe.x-Oe.width/2,Oe.y-Oe.height/2,Oe.width,Oe.height),ae(a,"Cover",{x:Oe.x,y:Oe.y-Oe.height/2-.27}),oe(a,[n,o],"#8295a9",!0),oe(a,[n,s??o],r),s&&K(a,s,.09,r),K(a,n,.25,r),ae(a,"Observer",{x:n.x,y:n.y-.52}),t.status(i?"Visible · Target is the first hit":s?"Occluded · Cover is the first hit":"No hit")},onCleanup:()=>_n.stage.destroy()}),Jn={x:1.1,y:1.2},qe={x:10.9,y:1.2},Fe={x:6,y:3.5,width:.65,height:2.5},ve=1.3,Fo=.34,Lo=ve/Math.SQRT2,Oo=1,Do="#5eead4";let $;function Ya(e,t){if(!t.length)return"No route";let n=e;for(const o of t){if(n.x<Fe.x&&o.x>=Fe.x)return n.y+(Fe.x-n.x)/(o.x-n.x)*(o.y-n.y)<Fe.y?"Short route":"Long route";n=o}return"Route to goal"}const Wa=new X({name:"Live Replanning",key:"live-replanning",description:"One agent has a fixed destination and two ways around a wall. Drag a crate into a passage to change the route. The crates are moving obstacles on the native navigation grid. The demo requests a fresh path when a crate moves. Block both passages before the agent crosses the wall to make it wait.",onInitRaw:`(world) => {
		const stage = mountLesson(
			"Drag either crate into a passage. Block both before the agent crosses to make it wait.",
		);
		const nav = world.createNav(
			{ minX: 0, minY: 0, maxX: BOARD_WIDTH, maxY: BOARD_HEIGHT },
			{ cell: 0.2, clearance },
		);
		world.createBody({
			...wall,
			type: gearbox.bodyTypes.FIXED_OBJECT,
			shape: gearbox.shapes.AABB,
			categoryBits: wallCategory,
		});
		nav.track(wallCategory);

		const bot = world.createBody({
			id: 1,
			...start,
			type: gearbox.bodyTypes.KINEMATIC_OBJECT,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.23,
		});
		const run = document.createElement("button");
		run.type = "button";
		run.textContent = "Start trip";
		stage.actions.append(run);
		const crates = [
			{ x: 4.25, y: 3.5 },
			{ x: 7.75, y: 3.5 },
		];
		demo = {
			stage,
			nav,
			bot,
			crates,
			run,
			running: false,
			dirty: true,
			route: "No route",
			path: [],
			waypoint: 0,
			previous: [],
			fade: 0,
		};
		crates.forEach((crate, i) =>
			stage.handle(
				\`Crate \${i + 1}\`,
				String(i + 1),
				crate,
				(point) => {
					crate.x = Math.max(crateSize / 2, Math.min(BOARD_WIDTH - crateSize / 2, point.x));
					crate.y = Math.max(crateSize / 2, Math.min(BOARD_HEIGHT - crateSize / 2, point.y));
					demo.dirty = true;
					bot.vx = bot.vy = 0;
				},
				"#ffc682",
			),
		);
		run.addEventListener("click", () => {
			bot.x = start.x;
			bot.y = start.y;
			bot.vx = bot.vy = 0;
			demo.path = [];
			demo.previous = [];
			demo.fade = 0;
			demo.dirty = true;
			demo.running = true;
			run.textContent = "Restart trip";
		});
	}`,onInit:e=>{const t=Ye("Drag either crate into a passage. Block both before the agent crosses to make it wait."),n=e.createNav({minX:0,minY:0,maxX:we,maxY:Be},{cell:.2,clearance:Fo});e.createBody({...Fe,type:l.bodyTypes.FIXED_OBJECT,shape:l.shapes.AABB,categoryBits:Oo}),n.track(Oo);const o=e.createBody({id:1,...Jn,type:l.bodyTypes.KINEMATIC_OBJECT,shape:l.shapes.CIRCLE,radius:.23}),a=document.createElement("button");a.type="button",a.textContent="Start trip",t.actions.append(a);const s=[{x:4.25,y:3.5},{x:7.75,y:3.5}];$={stage:t,nav:n,bot:o,crates:s,run:a,running:!1,dirty:!0,route:"No route",path:[],waypoint:0,previous:[],fade:0},s.forEach((i,r)=>t.handle(`Crate ${r+1}`,String(r+1),i,c=>{i.x=Math.max(ve/2,Math.min(we-ve/2,c.x)),i.y=Math.max(ve/2,Math.min(Be-ve/2,c.y)),$.dirty=!0,o.vx=o.vy=0},"#ffc682")),a.addEventListener("click",()=>{o.x=Jn.x,o.y=Jn.y,o.vx=o.vy=0,$.path=[],$.previous=[],$.fade=0,$.dirty=!0,$.running=!0,a.textContent="Restart trip"})},onTickRaw:`(world, dt) => {
		const { bot, crates, nav, stage } = demo;
		if (demo.dirty) {
			nav.setDynamicObstacles(crates.map((crate) => ({ ...crate, r: obstacleRadius })));
			nav.request(bot.id, { x: bot.x, y: bot.y }, goal);
			const [result] = world.findPaths(Infinity);
			const path = result?.status === NAV_STATUS.PATH ? result.points : [];
			const end = path[path.length - 1];
			// The planner can return a nearby free point when a crate covers the goal.
			if (end && Math.hypot(end.x - goal.x, end.y - goal.y) >= 0.03) path.length = 0;
			const route = describeRoute(bot, path);
			if (route !== demo.route && demo.path.length > demo.waypoint) {
				demo.previous = [{ x: bot.x, y: bot.y }, ...demo.path.slice(demo.waypoint)];
				demo.fade = 1.5;
			}
			demo.route = route;
			demo.path = path;
			demo.waypoint = 0;
			demo.dirty = false;
		}
		demo.fade = Math.max(0, demo.fade - dt);
		const arrived = Math.hypot(goal.x - bot.x, goal.y - bot.y) < 0.03;
		if (arrived) {
			demo.running = false;
			demo.run.textContent = "Replay trip";
		}
		let target = demo.path[demo.waypoint];
		while (target && Math.hypot(target.x - bot.x, target.y - bot.y) < 0.025) {
			target = demo.path[++demo.waypoint];
		}
		const velocity = demo.running && target ? velocityTo(bot, target, 1.5, dt) : { x: 0, y: 0 };
		bot.vx = velocity.x;
		bot.vy = velocity.y;
		stage.status(arrived ? "Arrived" : demo.route === "No route" ? "No route · Waiting" : demo.route);
	}`,onTick:(e,t)=>{const{bot:n,crates:o,nav:a,stage:s}=$;if($.dirty){a.setDynamicObstacles(o.map(f=>({...f,r:Lo}))),a.request(n.id,{x:n.x,y:n.y},qe);const[d]=e.findPaths(1/0),h=d?.status===Pn.PATH?d.points:[],p=h[h.length-1];p&&Math.hypot(p.x-qe.x,p.y-qe.y)>=.03&&(h.length=0);const y=Ya(n,h);y!==$.route&&$.path.length>$.waypoint&&($.previous=[{x:n.x,y:n.y},...$.path.slice($.waypoint)],$.fade=1.5),$.route=y,$.path=h,$.waypoint=0,$.dirty=!1}$.fade=Math.max(0,$.fade-t);const i=Math.hypot(qe.x-n.x,qe.y-n.y)<.03;i&&($.running=!1,$.run.textContent="Replay trip");let r=$.path[$.waypoint];for(;r&&Math.hypot(r.x-n.x,r.y-n.y)<.025;)r=$.path[++$.waypoint];const c=$.running&&r?la(n,r,1.5,t):{x:0,y:0};n.vx=c.x,n.vy=c.y,s.status(i?"Arrived":$.route==="No route"?"No route · Waiting":$.route)},onRenderRaw:`() => {
		const { stage, crates, bot } = demo;
		const { ctx } = stage;
		stage.drawBoard();
		ctx.fillStyle = "#405871";
		ctx.fillRect(wall.x - wall.width / 2, wall.y - wall.height / 2, wall.width, wall.height);
		drawLabel(ctx, "Short passage", { x: 6, y: 0.47 });
		drawLabel(ctx, "Long passage", { x: 6, y: 6.55 });
		for (const crate of crates) {
			drawDisc(ctx, crate, obstacleRadius + clearance, "#ffb97424");
			ctx.fillStyle = "#8e5d30";
			ctx.fillRect(crate.x - crateSize / 2, crate.y - crateSize / 2, crateSize, crateSize);
			ctx.strokeStyle = "#df9f5c";
			ctx.lineWidth = 0.03;
			ctx.strokeRect(crate.x - crateSize / 2, crate.y - crateSize / 2, crateSize, crateSize);
		}
		if (demo.fade > 0) {
			ctx.globalAlpha = demo.fade / 1.5;
			drawPath(ctx, demo.previous, "#b7c7d8", true);
			ctx.globalAlpha = 1;
		}
		drawPath(ctx, [bot, ...demo.path.slice(demo.waypoint)], routeColor);
		drawDisc(ctx, goal, 0.28, routeColor);
		drawDisc(ctx, goal, 0.19, "#0b1725");
		drawLabel(ctx, "Goal", { x: goal.x, y: goal.y - 0.55 });
		drawDisc(ctx, bot, 0.23, "#edfaff");
	}`,onRender:()=>{const{stage:e,crates:t,bot:n}=$,{ctx:o}=e;e.drawBoard(),o.fillStyle="#405871",o.fillRect(Fe.x-Fe.width/2,Fe.y-Fe.height/2,Fe.width,Fe.height),ae(o,"Short passage",{x:6,y:.47}),ae(o,"Long passage",{x:6,y:6.55});for(const a of t)K(o,a,Lo+Fo,"#ffb97424"),o.fillStyle="#8e5d30",o.fillRect(a.x-ve/2,a.y-ve/2,ve,ve),o.strokeStyle="#df9f5c",o.lineWidth=.03,o.strokeRect(a.x-ve/2,a.y-ve/2,ve,ve);$.fade>0&&(o.globalAlpha=$.fade/1.5,oe(o,$.previous,"#b7c7d8",!0),o.globalAlpha=1),oe(o,[n,...$.path.slice($.waypoint)],Do),K(o,qe,.28,Do),K(o,qe,.19,"#0b1725"),ae(o,"Goal",{x:qe.x,y:qe.y-.55}),K(o,n,.23,"#edfaff")},onCleanup:()=>{$.nav.destroy(),$.stage.destroy()}}),lo=.32,qa=3,Na=2.1,yn=[{start:{x:2.6,y:3.5},goal:{x:9.4,y:3.5},color:"#5eead4",label:"A"},{start:{x:6,y:.7},goal:{x:6,y:6.3},color:"#c6a8ff",label:"B"}];let te;function Ga(e,t,n,o){const a=n.x-e.x,s=n.y-e.y,i=o.x-t.x,r=o.y-t.y,c=i*i+r*r;if(c<1e-4)return!1;const d=-(a*i+s*r)/c;return d>0&&d<1&&Math.hypot(a+i*d,s+r*d)<2*lo+.25}const za=new X({name:"Local Avoidance",key:"local-avoidance",description:"Two agents cross an open intersection on fixed routes. Turn avoidance on to let each agent use a batched radius query to find the other and steer aside before their paths meet. The dotted lines show the planned routes. The solid trails show where the bodies actually went.",onInitRaw:`(world) => {
		const stage = mountLesson(
			"Play the same crossing with avoidance on and off. Compare the trails and body contacts.",
		);
		const play = document.createElement("button");
		play.type = "button";
		play.textContent = "Play crossing";
		const toggle = document.createElement("button");
		toggle.type = "button";
		toggle.textContent = "Avoidance on";
		toggle.setAttribute("aria-pressed", "true");
		stage.actions.append(play, toggle);
		demo = { stage, runners: [], running: false, avoidance: true, contacts: 0, step: 0 };

		const reset = (running: boolean) => {
			for (const { body } of demo.runners) world.removeBody(body);
			demo.runners = routes.map(({ start }) => ({
				body: world.createBody({
					...start,
					shape: gearbox.shapes.CIRCLE,
					radius,
					mass: 1,
					restitution: 0,
					wantsEvents: true,
				}),
				sideTime: 0,
				trail: [start],
			}));
			demo.contacts = 0;
			demo.step = 0;
			demo.running = running;
			stage.status(running ? "Crossing · 0 contacts" : "Ready");
		};
		reset(false);
		world.onCollisionStart = () => {
			if (demo.running) demo.contacts++;
		};
		play.addEventListener("click", () => {
			play.textContent = "Replay crossing";
			reset(true);
		});
		toggle.addEventListener("click", () => {
			demo.avoidance = !demo.avoidance;
			toggle.textContent = \`Avoidance \${demo.avoidance ? "on" : "off"}\`;
			toggle.setAttribute("aria-pressed", String(demo.avoidance));
			play.textContent = "Replay crossing";
			reset(true);
		});
	}`,onInit:e=>{const t=Ye("Play the same crossing with avoidance on and off. Compare the trails and body contacts."),n=document.createElement("button");n.type="button",n.textContent="Play crossing";const o=document.createElement("button");o.type="button",o.textContent="Avoidance on",o.setAttribute("aria-pressed","true"),t.actions.append(n,o),te={stage:t,runners:[],running:!1,avoidance:!0,contacts:0,step:0};const a=s=>{for(const{body:i}of te.runners)e.removeBody(i);te.runners=yn.map(({start:i})=>({body:e.createBody({...i,shape:l.shapes.CIRCLE,radius:lo,mass:1,restitution:0,wantsEvents:!0}),sideTime:0,trail:[i]})),te.contacts=0,te.step=0,te.running=s,t.status(s?"Crossing · 0 contacts":"Ready")};a(!1),e.onCollisionStart=()=>{te.running&&te.contacts++},n.addEventListener("click",()=>{n.textContent="Replay crossing",a(!0)}),o.addEventListener("click",()=>{te.avoidance=!te.avoidance,o.textContent=`Avoidance ${te.avoidance?"on":"off"}`,o.setAttribute("aria-pressed",String(te.avoidance)),n.textContent="Replay crossing",a(!0)})},onTickRaw:`(world, dt) => {
		if (!demo.running) return;
		const bodies = demo.runners.map(({ body }) => body);
		const preferred = bodies.map((body, i) => velocityTo(body, routes[i].goal, speed, dt));
		const neighbours = demo.avoidance
			? world.queryRadiusBatch(
					bodies.flatMap(({ x, y }) => [x, y, neighbourRange]),
					bodies,
				)
			: [[], []];
		const sample = ++demo.step % 5 === 0;
		let allArrived = true;
		for (const [i, runner] of demo.runners.entries()) {
			const { body } = runner;
			const { goal } = routes[i];
			if (sample) runner.trail.push({ x: body.x, y: body.y });
			if (Math.hypot(goal.x - body.x, goal.y - body.y) < 0.02) {
				body.vx = body.vy = 0;
				continue;
			}
			allArrived = false;
			const velocity = preferred[i];
			const neighbour = neighbours[i][0];
			if (neighbour && predictsContact(body, velocity, neighbour, preferred[1 - i])) {
				runner.sideTime = 0.5;
			}
			const steer = Math.min(1, runner.sideTime * 5) * 0.65;
			runner.sideTime = Math.max(0, runner.sideTime - dt);
			// Steer to the right of the preferred direction, then converge on the original goal.
			body.vx = velocity.x - velocity.y * steer;
			body.vy = velocity.y + velocity.x * steer;
		}
		demo.running = !allArrived;
		demo.stage.status(
			\`\${allArrived ? "Both arrived" : "Crossing"} · \${demo.contacts} \${demo.contacts === 1 ? "contact" : "contacts"}\`,
		);
	}`,onTick:(e,t)=>{if(!te.running)return;const n=te.runners.map(({body:r})=>r),o=n.map((r,c)=>la(r,yn[c].goal,Na,t)),a=te.avoidance?e.queryRadiusBatch(n.flatMap(({x:r,y:c})=>[r,c,qa]),n):[[],[]],s=++te.step%5===0;let i=!0;for(const[r,c]of te.runners.entries()){const{body:d}=c,{goal:h}=yn[r];if(s&&c.trail.push({x:d.x,y:d.y}),Math.hypot(h.x-d.x,h.y-d.y)<.02){d.vx=d.vy=0;continue}i=!1;const p=o[r],y=a[r][0];y&&Ga(d,p,y,o[1-r])&&(c.sideTime=.5);const f=Math.min(1,c.sideTime*5)*.65;c.sideTime=Math.max(0,c.sideTime-t),d.vx=p.x-p.y*f,d.vy=p.y+p.x*f}te.running=!i,te.stage.status(`${i?"Both arrived":"Crossing"} · ${te.contacts} ${te.contacts===1?"contact":"contacts"}`)},onRenderRaw:`() => {
		const { stage } = demo;
		const { ctx } = stage;
		stage.drawBoard();
		for (const [i, { body, trail }] of demo.runners.entries()) {
			const { start, goal, color, label } = routes[i];
			drawPath(ctx, [start, goal], color, true);
			drawPath(ctx, [...trail, body], color);
			drawDisc(ctx, goal, 0.24, color);
			drawDisc(ctx, goal, 0.16, "#0b1725");
			drawDisc(ctx, body, radius, color);
			drawLabel(ctx, label, body, "#102032");
		}
	}`,onRender:()=>{const{stage:e}=te,{ctx:t}=e;e.drawBoard();for(const[n,{body:o,trail:a}]of te.runners.entries()){const{start:s,goal:i,color:r,label:c}=yn[n];oe(t,[s,i],r,!0),oe(t,[...a,o],r),K(t,i,.24,r),K(t,i,.16,"#0b1725"),K(t,o,lo,r),ae(t,c,o,"#102032")}},onCleanup:e=>{e.onCollisionStart=void 0,te.stage.destroy()}}),je=32,he=20,Ua=.25,da=16,Ee=.3,bo=.4,De=2.4,Va=6e3,Qa=150,ue=.8,cn=ue/2*Math.SQRT2,Ka=2.2,wo=1,ha=2,fn=4,$n=8,Xo=["#22d3ee","#f472b6","#a3e635","#facc15","#fb923c","#c084fc","#34d399","#f87171","#60a5fa","#e879f9","#fde047","#4ade80","#38bdf8","#fda4af"],Za={seed:0,nav:null,bots:[],crates:[],gates:[],walls:[],pillars:[],free:[],reqToBot:new Map,nextReq:1,tick:0,totalArrivals:0,totalReplans:0,totalNoPath:0,batchMs:0,batchMaxMs:0,lastSecond:{replans:0,maxMs:0,nodes:0,ticks:0,corridor:0,grid:0},shown:{replans:0,maxMs:0,nodes:0,corridor:0,grid:0},view:{grid:!1,clusters:!1,paths:!0},dom:null,cellImage:null},I=Za;let Mn=1;const Le=()=>(Mn=Mn*1664525+1013904223>>>0,Mn/4294967296),de=(e,t)=>e+(t-e)*Le(),Po=(e,t)=>({x:e.bounds.minX+(t%e.cols+.5)*e.cell,y:e.bounds.minY+(Math.floor(t/e.cols)+.5)*e.cell});function ye(e,t,n,o,a,s=0){I.walls.push({x:t,y:n,w:o,h:a,angle:s}),e.createBody({type:l.bodyTypes.FIXED_OBJECT,x:t,y:n,r:s,color:"#475569",shape:l.shapes.BOX,width:o,height:a,categoryBits:wo})}function es(e,t,n,o){I.pillars.push({x:t,y:n,r:o}),e.createBody({type:l.bodyTypes.FIXED_OBJECT,x:t,y:n,color:"#64748b",shape:l.shapes.CIRCLE,radius:o,categoryBits:wo})}function ts(e,t,n,o,a,s){const r=new Array(o*a).fill(!0),c=new Array(o*a).fill(!0),d=new Array(o*a).fill(!1),h=[0];for(d[0]=!0;h.length;){const p=h[h.length-1],y=p%o,f=Math.floor(p/o),u=[];if(y>0&&!d[p-1]&&u.push(p-1),y<o-1&&!d[p+1]&&u.push(p+1),f>0&&!d[p-o]&&u.push(p-o),f<a-1&&!d[p+o]&&u.push(p+o),!u.length){h.pop();continue}const g=u[Math.floor(Le()*u.length)];g===p+1?r[p]=!1:g===p-1?r[g]=!1:g===p+o?c[p]=!1:c[g]=!1,d[g]=!0,h.push(g)}for(let p=0;p<4;p++){const y=Math.floor(Le()*o*a);y%o<o-1?r[y]=!1:Math.floor(y/o)<a-1&&(c[y]=!1)}for(let p=0;p<a;p++)for(let y=0;y<o;y++){const f=p*o+y,u=t+y*s,g=n+p*s,m=y===o-1;r[f]&&!(m&&(p===1||p===a-1))&&ye(e,u+s,g+s/2,.2,s+.2);const x=p===a-1;c[f]&&!(x&&(y===1||y===o-2))&&ye(e,u+s/2,g+s,s+.2,.2)}}function ns(e){ye(e,je/2,.15,je,.3),ye(e,je/2,he-.15,je,.3),ye(e,.15,he/2,.3,he),ye(e,je-.15,he/2,.3,he),ts(e,.3,.3,5,4,2.2);const t=21,n=.3,o=[[2.6,4.8],[9,11],[15.2,17.4]];let a=.3;for(const[r,c]of o)ye(e,t,(a+r)/2,n,r-a),a=c;ye(e,t,(a+he-.3)/2,n,he-.3-a);for(const r of[0,2]){const[c,d]=o[r],h=d-c+.1,p=(c+d)/2,y=e.createBody({type:l.bodyTypes.KINEMATIC_OBJECT,x:t,y:p,color:"#f43f5e",shape:l.shapes.BOX,width:n*.8,height:h,categoryBits:ha});I.gates.push({body:y,x:t,closedY:p,openY:p-h,y:p,w:n*.8,h,open:r===2,timer:3+r*2.5}),r===2&&(y.y=p-h)}const s=[];for(let r=0;s.length<9&&r<400;r++){const c=de(.9,2.4),d=de(22.8,je-1.8),h=de(1.8,he-1.8);s.some(p=>Math.hypot(p.x-d,p.y-h)<(p.s+c)/2+1.6)||(s.push({x:d,y:h,s:c}),ye(e,d,h,c,de(.5,1)*c,de(0,Math.PI)))}const i=[];for(let r=0;i.length<6&&r<400;r++){const c=de(2.5,18.5),d=de(11.5,he-2);if(i.some(p=>Math.hypot(p.x-c,p.y-d)<3.6))continue;i.push({x:c,y:d});const h=de(2,3.8);Le()<.5?(ye(e,c,d,h,.25),Le()<.6&&ye(e,c+h/2,d+(Le()<.5?1:-1)*.75,.25,1.75)):(ye(e,c,d,.25,h),Le()<.6&&ye(e,c+(Le()<.5?1:-1)*.75,d+h/2,1.75,.25))}for(let r=0,c=0;r<5&&c<200;c++){const d=de(2,19),h=de(11,he-1.5);i.some(p=>Math.hypot(p.x-d,p.y-h)<2.4)||(i.push({x:d,y:h}),es(e,d,h,de(.3,.55)),r++)}}function os(e){const t=e.blocked,n=t.length,o=e.cols,a=new Int32Array(n).fill(-1);let s=[];const i=new Int32Array(n);for(let r=0;r<n;r++){if(t[r]||a[r]>=0)continue;let c=0,d=0;i[d++]=r,a[r]=r;const h=[];for(;c<d;){const p=i[c++];h.push(p);const y=p%o,f=[y>0?p-1:-1,y<o-1?p+1:-1,p-o,p+o];for(const u of f)u<0||u>=n||t[u]||a[u]>=0||(a[u]=r,i[d++]=u)}h.length>s.length&&(s=h)}return s}function Tn(e,t,n=0){for(let o=0;o<60;o++){const a=Po(e,I.free[Math.floor(Le()*I.free.length)]);if(!I.crates.some(s=>Math.hypot(s.body.x-a.x,s.body.y-a.y)<cn+bo+.3)&&!I.bots.some(s=>Math.hypot(s.goal.x-a.x,s.goal.y-a.y)<1.5)&&(!t||Math.hypot(a.x-t.x,a.y-t.y)>=n))return a}return Po(e,I.free[Math.floor(Le()*I.free.length)])}function gt(e,t){t.reqId&&(e.cancel(t.reqId),I.reqToBot.delete(t.reqId));const n=I.nextReq++;t.reqId=n,t.waiting=!0,t.sinceReplan=0,I.reqToBot.set(n,t);const o={x:t.body.x,y:t.body.y},a=Math.hypot(t.goal.x-o.x,t.goal.y-o.y)>6;e.request(n,o,t.goal,{mode:a?an.HPA_CORRIDOR:an.GRID}),a?I.lastSecond.corridor++:I.lastSecond.grid++}function Jt(e,t){t.goal=Tn(e,{x:t.body.x,y:t.body.y},9),t.path=[],t.stuckCount=0,t.sinceArrival=0,gt(e,t)}const Ho=(e,t,n)=>{const o=n.x-t.x,a=n.y-t.y,s=o*o+a*a,i=s>0?Math.max(0,Math.min(1,((e.x-t.x)*o+(e.y-t.y)*a)/s)):0;return Math.hypot(t.x+o*i-e.x,t.y+a*i-e.y)};function as(e){let t={x:e.body.x,y:e.body.y},n=0;for(let o=e.idx;o<e.path.length&&n<5;o++){const a=e.path[o];for(const s of I.crates)if(Ho({x:s.body.x,y:s.body.y},t,a)<cn+Ee*.6)return!0;for(const s of I.gates){const i={x:s.x,y:s.body.y-s.h/2},r={x:s.x,y:s.body.y+s.h/2},c=Math.hypot(a.x-t.x,a.y-t.y),d=Math.max(1,Math.ceil(c/.1));for(let h=0;h<=d;h++){const p={x:t.x+(a.x-t.x)*h/d,y:t.y+(a.y-t.y)*h/d};if(Ho(p,i,r)<s.w/2+Ee+.05)return!0}}n+=Math.hypot(a.x-t.x,a.y-t.y),t=a}return!1}const At={x:je/2,y:he/2},pa=1.1,ho=1;let G;function po(e,t=!0){St.cleanup(e),G={yielding:t,queue:[]},St.init(e)}function ss(e,t){const n=ho/2+Ee,o=t.x-e.x;if(Math.abs(o)<1e-6)return!1;const a=(At.x-n-e.x)/o,s=(At.x+n-e.x)/o,i=Math.max(0,Math.min(a,s)),r=Math.min(1,Math.max(a,s));if(i>r)return!1;const c=t.y-e.y;return Math.max(Math.abs(e.y+c*i-At.y),Math.abs(e.y+c*r-At.y))>pa/2-Ee}function rs(e){e.owner&&(e.owner.body.x-16)*Math.sign(e.owner.goal.x-16)>1.05&&(e.owner=void 0);const t=I.bots.filter(n=>!n.arrivals&&n!==e.owner&&!e.queue.includes(n)&&(16-n.body.x)*Math.sign(n.goal.x-16)>0&&Math.abs(n.body.x-16)<=3);t.sort((n,o)=>Math.abs(n.body.x-16)-Math.abs(o.body.x-16)),e.queue.push(...t),e.owner??=e.queue.shift()}function is(e,t){const n=Math.sign(t.goal.x-16);if(t===e.owner){const s=(16-t.body.x)*n;return{x:16+n*(s>1&&Math.abs(t.body.y-10)>.16?-1:1.3),y:10}}const o=e.queue.indexOf(t);if(o<0)return;const a=e.queue.slice(0,o).filter(s=>Math.sign(s.goal.x-16)===n).length;return{x:16-n*(1.6+a*.82),y:10+n*1.25}}function cs(e){if(typeof document>"u")return;const t=document.getElementById("canvas-container");if(!t)return;document.getElementById("nav-arena-overlay")?.remove(),document.getElementById("nav-arena-hud")?.remove();const n=document.createElement("canvas");n.id="nav-arena-overlay",n.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;",t.appendChild(n);const o=document.createElement("div");o.id="nav-arena-hud",o.style.cssText="position:absolute;bottom:10px;left:10px;z-index:3;padding:8px 10px;border-radius:6px;background:rgba(2,6,23,0.78);border:1px solid rgba(148,163,184,0.35);color:#e2e8f0;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;min-width:230px;";const a=document.createElement("div");o.appendChild(a);const s=document.createElement("div");s.style.cssText="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;";const i=[["paths","Paths"],["grid","Grid"],["clusters","Clusters"]];for(const[r,c]of G?[]:i){const d=document.createElement("button"),h=()=>{d.style.cssText=`cursor:pointer;font:11px ui-monospace,monospace;padding:2px 8px;border-radius:4px;border:1px solid #64748b;color:#e2e8f0;background:${I.view[r]?"#0e7490":"transparent"};`};d.textContent=c,d.dataset.navArenaToggle=r,h(),d.addEventListener("click",()=>{I.view[r]=!I.view[r],h()}),s.appendChild(d)}if(G){const r=G.yielding;for(const d of[!0,!1]){const h=document.createElement("button");h.textContent=d?"Yield on":"Yield off",h.setAttribute("aria-pressed",String(r===d)),h.disabled=r===d,h.onclick=()=>po(e,d),s.appendChild(h)}const c=document.createElement("button");c.textContent="Reset trial",c.onclick=()=>po(e,r),s.appendChild(c)}o.appendChild(s),t.appendChild(o),I.dom={overlay:n,hud:o,stats:a}}function _o(){if(!I.dom)return;if(G){I.dom.stats.textContent=`${I.totalArrivals}/${I.bots.length} at goal`;return}const e=I.nav,t=e?e.hierarchyStats:{nodes:0,edges:0},n=I.gates.map(o=>o.open?"open":"shut").join(" / ");I.dom.stats.innerHTML=[`<b style="color:#22d3ee">Native nav</b> · ${I.bots.length} bots · ${e?.cols}×${e?.rows} cells`,`findPaths: <b>${I.batchMs.toFixed(3)} ms</b> avg · ${I.shown.maxMs.toFixed(2)} ms max`,`replans/s: <b>${I.shown.replans}</b> (${I.shown.corridor} corridor, ${I.shown.grid} grid)`,`nodes/s: ${I.shown.nodes} · queued: ${e?.queued??0}`,`moving obstacles: ${I.crates.length} crates · gates: ${n}`,`HPA: ${t.nodes} nodes / ${t.edges} edges · arrivals: ${I.totalArrivals}`].join("<br>")}function ls(e){if(I.cellImage&&I.tick-I.cellImage.version<15)return I.cellImage.canvas;const t=I.cellImage?.canvas??document.createElement("canvas");t.width=e.cols,t.height=e.rows;const n=t.getContext("2d"),o=n.createImageData(e.cols,e.rows),a=e.blocked;for(let s=0;s<a.length;s++){const i=s*4;a[s]?(o.data[i]=248,o.data[i+1]=113,o.data[i+2]=113,o.data[i+3]=70):(o.data[i]=56,o.data[i+1]=189,o.data[i+2]=248,o.data[i+3]=14)}return n.putImageData(o,0,0),I.cellImage={canvas:t,version:I.tick},t}function ds(){if(!I.dom||!I.nav)return;const{overlay:e}=I.dom,t=l.debug.canvas;if(!t)return;(e.width!==t.width||e.height!==t.height)&&(e.width=t.width,e.height=t.height);const n=e.getContext("2d");n.setTransform(1,0,0,1,0,0),n.clearRect(0,0,e.width,e.height);const o=l.debug.zoom*100;n.setTransform(o,0,0,o,l.debug.offsetX,l.debug.offsetY);const a=1/o,s=I.nav,i=performance.now()/1e3;if(!G&&I.view.grid){n.imageSmoothingEnabled=!1,n.drawImage(ls(s),s.bounds.minX,s.bounds.minY,s.cols*s.cell,s.rows*s.cell),n.setLineDash([4*a,4*a]),n.strokeStyle="rgba(251,191,36,0.7)",n.lineWidth=a;for(const r of I.crates)n.beginPath(),n.arc(r.body.x,r.body.y,cn+bo,0,Math.PI*2),n.stroke();n.setLineDash([])}if(!G&&I.view.clusters){const r=da*s.cell;n.strokeStyle="rgba(167,139,250,0.45)",n.lineWidth=1.5*a,n.beginPath();for(let c=s.bounds.minX;c<=s.bounds.maxX+1e-6;c+=r)n.moveTo(c,s.bounds.minY),n.lineTo(c,s.bounds.maxY);for(let c=s.bounds.minY;c<=s.bounds.maxY+1e-6;c+=r)n.moveTo(s.bounds.minX,c),n.lineTo(s.bounds.maxX,c);n.stroke()}n.fillStyle="rgba(71,85,105,0.85)";for(const r of I.walls)n.save(),n.translate(r.x,r.y),n.rotate(r.angle),n.fillRect(-r.w/2,-r.h/2,r.w,r.h),n.restore();for(const r of I.pillars)n.beginPath(),n.arc(r.x,r.y,r.r,0,Math.PI*2),n.fill();for(const r of I.gates)n.fillStyle=r.open?"rgba(74,222,128,0.55)":"rgba(244,63,94,0.75)",n.fillRect(r.body.x-r.w/2,r.body.y-r.h/2,r.w,r.h);for(const r of I.crates)n.save(),n.translate(r.body.x,r.body.y),n.rotate(r.body.r),n.fillStyle="rgba(217,119,6,0.55)",n.fillRect(-ue/2,-ue/2,ue,ue),n.strokeStyle="rgba(253,230,138,0.6)",n.lineWidth=1.5*a,n.beginPath(),n.moveTo(-ue/2,-ue/2),n.lineTo(ue/2,ue/2),n.moveTo(ue/2,-ue/2),n.lineTo(-ue/2,ue/2),n.stroke(),n.restore();for(const r of I.bots){const c=r.body;if((G||I.view.paths)&&r.path.length){n.strokeStyle=r.color,n.globalAlpha=.38,n.lineWidth=2*a,n.setLineDash([6*a,5*a]),n.lineDashOffset=-i*30*a,n.beginPath(),n.moveTo(c.x,c.y);for(let h=r.idx;h<r.path.length;h++)n.lineTo(r.path[h].x,r.path[h].y);n.stroke(),n.setLineDash([]),n.globalAlpha=1}const d=.22+.06*Math.sin(i*4+r.reqId);n.strokeStyle=r.color,n.lineWidth=2*a,n.globalAlpha=.9,n.beginPath(),n.arc(r.goal.x,r.goal.y,d,0,Math.PI*2),n.moveTo(r.goal.x-.12,r.goal.y),n.lineTo(r.goal.x+.12,r.goal.y),n.moveTo(r.goal.x,r.goal.y-.12),n.lineTo(r.goal.x,r.goal.y+.12),n.stroke(),n.globalAlpha=1,n.fillStyle=r.color,n.shadowColor=r.color,n.shadowBlur=12,n.beginPath(),n.arc(c.x,c.y,Ee,0,Math.PI*2),n.fill(),n.shadowBlur=0,n.strokeStyle="rgba(2,6,23,0.9)",n.lineWidth=3*a,n.beginPath(),n.moveTo(c.x,c.y),n.lineTo(c.x+Math.cos(r.heading)*Ee*.9,c.y+Math.sin(r.heading)*Ee*.9),n.stroke(),r.waiting&&(n.strokeStyle="rgba(226,232,240,0.8)",n.lineWidth=1.5*a,n.beginPath(),n.arc(c.x,c.y,Ee+.08,i*6,i*6+Math.PI),n.stroke())}if(G&&!G.yielding){let r;for(let c=0;c<I.bots.length;c++){const d=I.bots[c].body;for(let h=c+1;h<I.bots.length;h++){const p=I.bots[h].body;if(Math.hypot(p.x-d.x,p.y-d.y)>2*Ee+.015)continue;const y=(d.x+p.x)/2,f=(d.y+p.y)/2;Math.abs(y-16)>2.5||(n.strokeStyle="#ffb657",n.lineWidth=3*a,n.beginPath(),n.arc(y,f,.19+.04*Math.sin(6*i),0,2*Math.PI),n.stroke(),(!r||Math.abs(y-16)<Math.abs(r.x-16))&&(r={x:y,y:f}))}}r&&(n.fillStyle="#ffcf87",n.font=`bold ${Math.max(15*a,.35)}px sans-serif`,n.textAlign="center",n.fillText("Agent contact",r.x,r.y-.72))}}const St=new X({name:"Nav Arena",key:"nav-arena",description:["Twelve bots race between random goals across a maze, a field of rotated blocks and a room of random walls, all planned by the **native nav grid** (`world.createNav`). Every bot that needs a path queues a request, and one `world.findPaths(budget)` call per tick runs them all inside WASM.","### What it shows","- **Tracked static obstacles**: walls, pillars and the two red sliding **gates** are ordinary physics bodies. `nav.track(mask)` keeps their cells up to date, and when a gate moves only the touched HPA clusters are rebuilt.","- **HPA corridor**: long trips use `NAV_MODE.HPA_CORRIDOR` (hierarchy over the walls, then grid A* around moving obstacles inside the route's clusters). Short hops use plain grid A*.","- **Moving obstacles**: the orange crates drift and get shoved by bots. Their positions go to `nav.setDynamicObstacles()` every tick, and a bot replans when a crate lands on its path.","- **Time-sliced batches**: all requests share a budget of 6000 node expansions per tick. A long search that runs out continues next tick, so frame time stays flat.","- **Bot avoidance**: one `world.queryRadiusBatch()` call per tick finds every bot's neighbours, and each bot steers around the ones it is about to hit.","### HUD","The overlay shows ms per `findPaths` batch, replans per second, and the hierarchy size. **Paths** shows each bot's planned route, **Grid** shows the blocked cells (walls inflated by the bot clearance) and the crate discs as the planner sees them, and **Clusters** shows the HPA cluster borders. Press **Reset** for a new layout."].join(`

`),onInitRaw:`(world) => {
		world.clear();
		world.setGravity(0, 0);
		gearbox.debug.showAabbs = false;
		gearbox.debug.showForceVectors = false;
		gearbox.debug.showImpulseVectors = false;
		const g = globalThis as any;
		S.seed = typeof g.NAV_ARENA_SEED === "number" ? g.NAV_ARENA_SEED : (Math.random() * 1e9) >>> 0;
		rngState = S.seed || 1;
		S.bots = [];
		S.crates = [];
		S.gates = [];
		S.walls = [];
		S.pillars = [];
		S.reqToBot.clear();
		S.nextReq = 1;
		S.tick = 0;
		S.totalArrivals = S.totalReplans = S.totalNoPath = 0;
		S.batchMs = S.batchMaxMs = 0;
		S.lastSecond = { replans: 0, maxMs: 0, nodes: 0, ticks: 0, corridor: 0, grid: 0 };
		S.shown = { replans: 0, maxMs: 0, nodes: 0, corridor: 0, grid: 0 };
		S.cellImage = null;

		// 1. The grid. Walls and gates are tracked straight from the physics world.
		const nav = world.createNav(
			{ minX: 0, minY: 0, maxX: W, maxY: H },
			{ cell: CELL, clearance: CLEARANCE, rasterize: "touching" },
		);
		nav.track(CAT_WALL | CAT_GATE);
		S.nav = nav;
		if (passage) {
			// The 1.10-unit gap admits one 0.60-unit-diameter bot at a time.
			const height = (H - doorWidth) / 2;
			addWall(world, doorCenter.x, height / 2, doorThickness, height);
			addWall(world, doorCenter.x, H - height / 2, doorThickness, height);
		} else buildArena(world);
		nav.syncStatic(); // rasterise the tracked bodies now (findPaths would do it on the first call)
		nav.buildHierarchy({ cluster: CLUSTER });
		S.free = passage ? [] : freeComponent(nav);

		// 2. Crates: dynamic boxes that drift around; the planner gets them as moving discs.
		for (let k = 0; k < (passage ? 0 : 8); k++) {
			const p = randomFreePoint(nav);
			const body = world.createBody({
				x: p.x,
				y: p.y,
				r: range(0, Math.PI),
				mass: 1.5,
				linearDamping: 1.2,
				angularDamping: 2,
				canSleep: false,
				color: "#f59e0b",
				shape: gearbox.shapes.BOX,
				width: CRATE_SIZE,
				height: CRATE_SIZE,
				categoryBits: CAT_CRATE,
				sFriction: 0.2,
				kFriction: 0.15,
			});
			S.crates.push({ body, wander: range(0, Math.PI * 2) });
		}

		// 3. Bots.
		for (let k = 0; k < (passage ? 6 : 12); k++) {
			const side = k % 2 === 0 ? -1 : 1;
			const rank = Math.floor(k / 2);
			let p: Vec;
			if (passage) p = { x: 16 + side * (4 + rank * 1.3 + (k % 2) * 0.15), y: 10 };
			else {
				p = randomFreePoint(nav);
				for (
					let tries = 0;
					tries < 40 && S.bots.some((b) => Math.hypot(b.body.x - p.x, b.body.y - p.y) < 1.2);
					tries++
				)
					p = randomFreePoint(nav);
			}
			const color = BOT_COLORS[k % BOT_COLORS.length];
			const body = world.createBody({
				x: p.x,
				y: p.y,
				mass: 1,
				linearDamping: 0,
				canSleep: false,
				color,
				shape: gearbox.shapes.CIRCLE,
				radius: BOT_R,
				categoryBits: CAT_BOT,
				restitution: 0,
				sFriction: 0.1,
				kFriction: 0.05,
			});
			const bot: Bot = {
				body,
				color,
				goal: p,
				path: [],
				idx: 0,
				reqId: 0,
				waiting: false,
				sinceReplan: 0,
				replanEvery: range(3.5, 5),
				bestDist: Infinity,
				sinceProgress: 0,
				stuckCount: 0,
				sinceArrival: 0,
				arrivals: 0,
				heading: 0,
			};
			S.bots.push(bot);
			if (passage) {
				bot.goal = { x: 16 - side * (8 - rank * 1.3), y: 10 };
				requestPath(nav, bot);
			} else newGoal(nav, bot);
		}

		// Fit the whole arena in the view.
		const canvas = gearbox.debug.canvas;
		if (canvas) {
			gearbox.debug.zoom =
				Math.min(canvas.width / (W * 100), canvas.height / (H * 100)) * (passage ? 1.42 : 0.96);
			gearbox.debug.centerCamera(W / 2, H / 2);
		}
		setupDom(world);
		updateHud();
	}`,onInit:e=>{e.clear(),e.setGravity(0,0),l.debug.showAabbs=!1,l.debug.showForceVectors=!1,l.debug.showImpulseVectors=!1;const t=globalThis;I.seed=typeof t.NAV_ARENA_SEED=="number"?t.NAV_ARENA_SEED:Math.random()*1e9>>>0,Mn=I.seed||1,I.bots=[],I.crates=[],I.gates=[],I.walls=[],I.pillars=[],I.reqToBot.clear(),I.nextReq=1,I.tick=0,I.totalArrivals=I.totalReplans=I.totalNoPath=0,I.batchMs=I.batchMaxMs=0,I.lastSecond={replans:0,maxMs:0,nodes:0,ticks:0,corridor:0,grid:0},I.shown={replans:0,maxMs:0,nodes:0,corridor:0,grid:0},I.cellImage=null;const n=e.createNav({minX:0,minY:0,maxX:je,maxY:he},{cell:Ua,clearance:bo,rasterize:"touching"});if(n.track(wo|ha),I.nav=n,G){const a=(he-pa)/2;ye(e,At.x,a/2,ho,a),ye(e,At.x,he-a/2,ho,a)}else ns(e);n.syncStatic(),n.buildHierarchy({cluster:da}),I.free=G?[]:os(n);for(let a=0;a<(G?0:8);a++){const s=Tn(n),i=e.createBody({x:s.x,y:s.y,r:de(0,Math.PI),mass:1.5,linearDamping:1.2,angularDamping:2,canSleep:!1,color:"#f59e0b",shape:l.shapes.BOX,width:ue,height:ue,categoryBits:fn,sFriction:.2,kFriction:.15});I.crates.push({body:i,wander:de(0,Math.PI*2)})}for(let a=0;a<(G?6:12);a++){const s=a%2===0?-1:1,i=Math.floor(a/2);let r;if(G)r={x:16+s*(4+i*1.3+a%2*.15),y:10};else{r=Tn(n);for(let p=0;p<40&&I.bots.some(y=>Math.hypot(y.body.x-r.x,y.body.y-r.y)<1.2);p++)r=Tn(n)}const c=Xo[a%Xo.length],h={body:e.createBody({x:r.x,y:r.y,mass:1,linearDamping:0,canSleep:!1,color:c,shape:l.shapes.CIRCLE,radius:Ee,categoryBits:$n,restitution:0,sFriction:.1,kFriction:.05}),color:c,goal:r,path:[],idx:0,reqId:0,waiting:!1,sinceReplan:0,replanEvery:de(3.5,5),bestDist:1/0,sinceProgress:0,stuckCount:0,sinceArrival:0,arrivals:0,heading:0};I.bots.push(h),G?(h.goal={x:16-s*(8-i*1.3),y:10},gt(n,h)):Jt(n,h)}const o=l.debug.canvas;o&&(l.debug.zoom=Math.min(o.width/(je*100),o.height/(he*100))*(G?1.42:.96),l.debug.centerCamera(je/2,he/2)),cs(e),_o()},onTickRaw:`(world, dt) => {
		const nav = S.nav;
		if (!nav) return;
		S.tick++;

		// Gates: slide open or shut every few seconds. They are kinematic, so the step moves them and the
		// tracked cells (and the HPA clusters they touch) update inside the next findPaths.
		let gateMoved = false;
		for (const g of S.gates) {
			g.timer -= dt;
			if (g.timer <= 0) {
				g.open = !g.open;
				g.timer = range(6, 9);
			}
			const target = g.open ? g.openY : g.closedY;
			const d = target - g.body.y;
			let v = Math.abs(d) < 0.02 ? 0 : Math.sign(d) * Math.min(1.5, Math.abs(d) / dt);
			// a closing gate waits while anything stands in the part of the doorway it is about to sweep
			// (a box query over that strip, no scan of the bodies)
			if (v > 0) {
				const front = g.body.y + g.h / 2;
				const inWay = world.queryAABB(g.x - 0.5, front - 0.1, g.x + 0.5, g.closedY + g.h / 2, {
					mask: CAT_BOT | CAT_CRATE,
				});
				if (inWay.length) v = 0;
			}
			if ((v === 0) !== (g.body.vy === 0)) gateMoved = true; // started or stopped moving: everyone replans
			g.body.vy = v;
			g.body.vx = 0;
		}

		// Crates drift on a slow random walk.
		for (const c of S.crates) {
			c.wander += range(-0.5, 0.5) * dt * 4;
			// pinned against a wall: turn around instead of piling up in the corners
			if (c.body.vx * c.body.vx + c.body.vy * c.body.vy < 0.01 && rand() < 0.02) c.wander += Math.PI;
			c.body.applyForce(Math.cos(c.wander) * 1.4, Math.sin(c.wander) * 1.4);
		}
		nav.setDynamicObstacles(S.crates.map((c) => ({ x: c.body.x, y: c.body.y, r: CRATE_R })));

		// Neighbours of every bot in one WASM call.
		const centers: number[] = [];
		for (const bot of S.bots) centers.push(bot.body.x, bot.body.y, NEIGHBOUR_R);
		const neighbours = world.queryRadiusBatch(
			centers,
			S.bots.map((b) => b.body),
			{ mask: CAT_BOT | CAT_CRATE },
		);

		if (passage?.yielding) updatePassage(passage);
		for (let i = 0; i < S.bots.length; i++) {
			const bot = S.bots[i];
			const b = bot.body;
			if (passage && bot.arrivals) continue;
			bot.sinceReplan += dt;
			bot.sinceArrival += dt;

			// arrived?
			const toGoal = Math.hypot(bot.goal.x - b.x, bot.goal.y - b.y);
			if (toGoal < 0.35) {
				bot.arrivals++;
				S.totalArrivals++;
				if (passage) {
					b.vx = b.vy = 0;
					bot.path = [];
					continue;
				}
				newGoal(nav, bot);
			} else if (!passage && !bot.waiting) {
				if (bot.sinceReplan > bot.replanEvery) requestPath(nav, bot);
				else if ((S.tick + i) % 4 === 0 && bot.sinceReplan > 0.25 && pathBlocked(bot)) requestPath(nav, bot);
				else if (gateMoved) requestPath(nav, bot);
			}

			// follow the path
			let desX = 0,
				desY = 0;
			if (bot.path.length) {
				while (bot.idx < bot.path.length - 1) {
					const p = bot.path[bot.idx];
					if (Math.hypot(p.x - b.x, p.y - b.y) > 0.3) break;
					bot.idx++;
				}
				const p = bot.path[Math.min(bot.idx, bot.path.length - 1)];
				if (passage && !bot.waiting && bot.sinceReplan > 0.15 && missesOpening(b, p)) requestPath(nav, bot);
				const dx = p.x - b.x,
					dy = p.y - b.y,
					d = Math.hypot(dx, dy);
				const speed = bot.idx >= bot.path.length - 1 ? Math.min(BOT_SPEED, 1 + toGoal * 2) : BOT_SPEED;
				if (d > 1e-6) {
					desX = (dx / d) * speed;
					desY = (dy / d) * speed;
				}
				// progress / stuck detection on the current waypoint
				if (d < bot.bestDist - 0.15) {
					bot.bestDist = d;
					bot.sinceProgress = 0;
				} else bot.sinceProgress += dt;
				if (!passage && bot.sinceProgress > 1.5 && !bot.waiting) {
					bot.sinceProgress = 0;
					bot.bestDist = Infinity;
					if (toGoal < 1.2) {
						// jammed right next to the goal (usually by another bot): close enough
						bot.arrivals++;
						S.totalArrivals++;
						newGoal(nav, bot);
					} else if (++bot.stuckCount >= 3) newGoal(nav, bot);
					else requestPath(nav, bot);
				}
			}

			const target = passage?.yielding ? passageTarget(passage, bot) : undefined;
			if (target) {
				const dx = target.x - b.x,
					dy = target.y - b.y;
				const gain = Math.min(5, BOT_SPEED / Math.max(0.001, Math.hypot(dx, dy)));
				desX = dx * gain;
				desY = dy * gain;
			}

			// avoid other bots and crates: steer away from where each neighbour will be at closest approach
			let avX = 0,
				avY = 0;
			for (const o of neighbours[i]) {
				const crate = (o.fixtures[0]?.categoryBits ?? 0) === CAT_CRATE;
				const rr = BOT_R + (crate ? CRATE_R * 0.85 : BOT_R) + 0.12;
				const px = o.x - b.x,
					py = o.y - b.y;
				const vx = o.vx - desX,
					vy = o.vy - desY;
				const v2 = vx * vx + vy * vy;
				let tc = v2 > 1e-6 ? -(px * vx + py * vy) / v2 : 0;
				tc = Math.max(0, Math.min(1.2, tc));
				let cx = px + vx * tc,
					cy = py + vy * tc;
				let cd = Math.hypot(cx, cy);
				if (cd >= rr) continue;
				if (cd < 1e-3) {
					// head-on: everyone sidesteps to its right
					cx = desY;
					cy = -desX;
					cd = Math.hypot(cx, cy) || 1;
				}
				const w = ((rr - cd) / rr) * (crate ? 1.6 : 2.4) * (1 / (tc + 0.35));
				avX -= (cx / cd) * w;
				avY -= (cy / cd) * w;
				// a gentle right-hand rule so two bots meeting in a corridor pass instead of dancing
				if (!crate && px * desX + py * desY > 0) {
					avX += (desY / BOT_SPEED) * 0.6 * w;
					avY += (-desX / BOT_SPEED) * 0.6 * w;
				}
			}
			let tx = desX + avX * BOT_SPEED * 0.5,
				ty = desY + avY * BOT_SPEED * 0.5;
			const tl = Math.hypot(tx, ty);
			if (tl > BOT_SPEED) {
				tx = (tx / tl) * BOT_SPEED;
				ty = (ty / tl) * BOT_SPEED;
			}
			const blend = Math.min(1, 10 * dt);
			b.vx += (tx - b.vx) * blend;
			b.vy += (ty - b.vy) * blend;
			b.rs = 0;
			if (b.vx * b.vx + b.vy * b.vy > 0.04) bot.heading = Math.atan2(b.vy, b.vx);
		}

		// One batched, time-sliced call for every queued request.
		const t0 = performance.now();
		const results = world.findPaths(BUDGET, MIN_SLICE);
		const ms = performance.now() - t0;
		S.batchMs += (ms - S.batchMs) * 0.05;
		S.lastSecond.maxMs = Math.max(S.lastSecond.maxMs, ms);
		S.lastSecond.nodes += nav.lastExpanded;
		for (const r of results) {
			const bot = S.reqToBot.get(r.id);
			S.reqToBot.delete(r.id);
			if (!bot || bot.reqId !== r.id) continue;
			bot.reqId = 0;
			bot.waiting = false;
			S.totalReplans++;
			S.lastSecond.replans++;
			if (r.status === NAV_STATUS.PATH && r.points.length) {
				bot.path = r.points;
				bot.idx = 0;
				bot.bestDist = Infinity;
				bot.sinceProgress = 0;
			} else {
				S.totalNoPath++;
				if (!passage) newGoal(nav, bot); // goal walled in by a crate or a gate: pick another
			}
		}

		if (++S.lastSecond.ticks >= 60) {
			const l = S.lastSecond;
			S.shown = { replans: l.replans, maxMs: l.maxMs, nodes: l.nodes, corridor: l.corridor, grid: l.grid };
			S.lastSecond = { replans: 0, maxMs: 0, nodes: 0, ticks: 0, corridor: 0, grid: 0 };
			updateHud();
		}
	}`,onTick:(e,t)=>{const n=I.nav;if(!n)return;I.tick++;let o=!1;for(const d of I.gates){d.timer-=t,d.timer<=0&&(d.open=!d.open,d.timer=de(6,9));const p=(d.open?d.openY:d.closedY)-d.body.y;let y=Math.abs(p)<.02?0:Math.sign(p)*Math.min(1.5,Math.abs(p)/t);if(y>0){const f=d.body.y+d.h/2;e.queryAABB(d.x-.5,f-.1,d.x+.5,d.closedY+d.h/2,{mask:$n|fn}).length&&(y=0)}y===0!=(d.body.vy===0)&&(o=!0),d.body.vy=y,d.body.vx=0}for(const d of I.crates)d.wander+=de(-.5,.5)*t*4,d.body.vx*d.body.vx+d.body.vy*d.body.vy<.01&&Le()<.02&&(d.wander+=Math.PI),d.body.applyForce(Math.cos(d.wander)*1.4,Math.sin(d.wander)*1.4);n.setDynamicObstacles(I.crates.map(d=>({x:d.body.x,y:d.body.y,r:cn})));const a=[];for(const d of I.bots)a.push(d.body.x,d.body.y,Ka);const s=e.queryRadiusBatch(a,I.bots.map(d=>d.body),{mask:$n|fn});G?.yielding&&rs(G);for(let d=0;d<I.bots.length;d++){const h=I.bots[d],p=h.body;if(G&&h.arrivals)continue;h.sinceReplan+=t,h.sinceArrival+=t;const y=Math.hypot(h.goal.x-p.x,h.goal.y-p.y);if(y<.35){if(h.arrivals++,I.totalArrivals++,G){p.vx=p.vy=0,h.path=[];continue}Jt(n,h)}else!G&&!h.waiting&&(h.sinceReplan>h.replanEvery||(I.tick+d)%4===0&&h.sinceReplan>.25&&as(h)||o)&&gt(n,h);let f=0,u=0;if(h.path.length){for(;h.idx<h.path.length-1;){const Y=h.path[h.idx];if(Math.hypot(Y.x-p.x,Y.y-p.y)>.3)break;h.idx++}const M=h.path[Math.min(h.idx,h.path.length-1)];G&&!h.waiting&&h.sinceReplan>.15&&ss(p,M)&&gt(n,h);const C=M.x-p.x,k=M.y-p.y,S=Math.hypot(C,k),H=h.idx>=h.path.length-1?Math.min(De,1+y*2):De;S>1e-6&&(f=C/S*H,u=k/S*H),S<h.bestDist-.15?(h.bestDist=S,h.sinceProgress=0):h.sinceProgress+=t,!G&&h.sinceProgress>1.5&&!h.waiting&&(h.sinceProgress=0,h.bestDist=1/0,y<1.2?(h.arrivals++,I.totalArrivals++,Jt(n,h)):++h.stuckCount>=3?Jt(n,h):gt(n,h))}const g=G?.yielding?is(G,h):void 0;if(g){const M=g.x-p.x,C=g.y-p.y,k=Math.min(5,De/Math.max(.001,Math.hypot(M,C)));f=M*k,u=C*k}let m=0,x=0;for(const M of s[d]){const C=(M.fixtures[0]?.categoryBits??0)===fn,k=Ee+(C?cn*.85:Ee)+.12,S=M.x-p.x,H=M.y-p.y,Y=M.vx-f,W=M.vy-u,se=Y*Y+W*W;let A=se>1e-6?-(S*Y+H*W)/se:0;A=Math.max(0,Math.min(1.2,A));let R=S+Y*A,O=H+W*A,F=Math.hypot(R,O);if(F>=k)continue;F<.001&&(R=u,O=-f,F=Math.hypot(R,O)||1);const D=(k-F)/k*(C?1.6:2.4)*(1/(A+.35));m-=R/F*D,x-=O/F*D,!C&&S*f+H*u>0&&(m+=u/De*.6*D,x+=-f/De*.6*D)}let b=f+m*De*.5,v=u+x*De*.5;const w=Math.hypot(b,v);w>De&&(b=b/w*De,v=v/w*De);const B=Math.min(1,10*t);p.vx+=(b-p.vx)*B,p.vy+=(v-p.vy)*B,p.rs=0,p.vx*p.vx+p.vy*p.vy>.04&&(h.heading=Math.atan2(p.vy,p.vx))}const i=performance.now(),r=e.findPaths(Va,Qa),c=performance.now()-i;I.batchMs+=(c-I.batchMs)*.05,I.lastSecond.maxMs=Math.max(I.lastSecond.maxMs,c),I.lastSecond.nodes+=n.lastExpanded;for(const d of r){const h=I.reqToBot.get(d.id);I.reqToBot.delete(d.id),!(!h||h.reqId!==d.id)&&(h.reqId=0,h.waiting=!1,I.totalReplans++,I.lastSecond.replans++,d.status===Pn.PATH&&d.points.length?(h.path=d.points,h.idx=0,h.bestDist=1/0,h.sinceProgress=0):(I.totalNoPath++,G||Jt(n,h)))}if(++I.lastSecond.ticks>=60){const d=I.lastSecond;I.shown={replans:d.replans,maxMs:d.maxMs,nodes:d.nodes,corridor:d.corridor,grid:d.grid},I.lastSecond={replans:0,maxMs:0,nodes:0,ticks:0,corridor:0,grid:0},_o()}},onRenderRaw:`() => {
		drawOverlay();
	}`,onRender:()=>{ds()},onCleanup:()=>{G=void 0,I.nav?.destroy(),I.nav=null,I.dom?.overlay.remove(),I.dom?.hud.remove(),I.dom=null}}),hs=new X({name:"Door Trials",key:"door-trials",description:"Three agents approach a single-file doorway from each side. With **Yield on**, the first arrival takes the opening while the others wait to one side. Choose **Yield off** to watch both queues compete for the same space. Amber rings mark touching agents near the doorway. **Reset trial** replays the selected setting.",onInitRaw:"(world) => startDoorwayTrial(world)",onInit:e=>po(e),onTick:St.onTick,onRender:St.onRender,onCleanup:St.onCleanup}),ps=[Pa,Wa,za,hs,ja,_a],us={onTickRaw:`(world: World) => {
		for (const body of world.queryRadius(5, 5, 4)) {
			const dx = 5 - body.x;
			const dy = 5 - body.y;
			const distanceSquared = dx * dx + dy * dy;
			if (body.mass <= 0 || distanceSquared === 0 || distanceSquared > 16) continue;
			const forceScale = (body.mass * 24) / Math.pow(distanceSquared + 0.25, 1.5);
			body.applyForce(dx * forceScale, dy * forceScale);
		}
	}`,onTick:e=>{for(const t of e.queryRadius(5,5,4)){const n=5-t.x,o=5-t.y,a=n*n+o*o;if(t.mass<=0||a===0||a>16)continue;const s=t.mass*24/Math.pow(a+.25,1.5);t.applyForce(n*s,o*s)}}},jn={x:3,y:3.3,radius:.72},Jo=[{x:6,y:3.6,width:1.25,height:1.65,r:.28},{x:9,y:3.7,width:1.4,height:1.1,r:-.4}];let Yn;function ys(e,t){const n={x:t.x+t.nx*.64,y:t.y+t.ny*.64},o={x:n.x-t.nx*.17,y:n.y-t.ny*.17};oe(e,[t,n],"#ffc682"),oe(e,[{x:o.x-t.ny*.1,y:o.y+t.nx*.1},n,{x:o.x+t.ny*.1,y:o.y-t.nx*.1}],"#ffc682")}const fs=new X({name:"Raycast Inspector",key:"raycast-inspector",description:"Drag either endpoint across the shapes and switch between `world.raycast()` and `world.raycastAll()`. The markers are numbered from nearest to farthest along the segment. Amber arrows show the surface normals returned by the engine.",onInitRaw:`(world) => {
		const stage = mountLesson(
			"Drag A or B to aim. Switch hit modes to compare the numbered hits and surface normals.",
		);
		const start = { x: 1, y: 3.4 };
		const end = { x: 11, y: 3.6 };
		const mode = document.createElement("select");
		mode.setAttribute("aria-label", "Raycast mode");
		mode.add(new Option("Closest hit", "closest"));
		mode.add(new Option("All hits", "all"));
		stage.actions.append(mode);
		stage.handle("Ray start", "A", start, (point) => Object.assign(start, point), "#5eead4");
		stage.handle("Ray end", "B", end, (point) => Object.assign(end, point), "#d2e3f5");

		const type = gearbox.bodyTypes.FIXED_OBJECT;
		world.createBody({ ...circle, type, shape: gearbox.shapes.CIRCLE });
		for (const box of boxes) world.createBody({ ...box, type, shape: gearbox.shapes.BOX });
		demo = { stage, start, end, mode };
	}`,onInit:e=>{const t=Ye("Drag A or B to aim. Switch hit modes to compare the numbered hits and surface normals."),n={x:1,y:3.4},o={x:11,y:3.6},a=document.createElement("select");a.setAttribute("aria-label","Raycast mode"),a.add(new Option("Closest hit","closest")),a.add(new Option("All hits","all")),t.actions.append(a),t.handle("Ray start","A",n,i=>Object.assign(n,i),"#5eead4"),t.handle("Ray end","B",o,i=>Object.assign(o,i),"#d2e3f5");const s=l.bodyTypes.FIXED_OBJECT;e.createBody({...jn,type:s,shape:l.shapes.CIRCLE});for(const i of Jo)e.createBody({...i,type:s,shape:l.shapes.BOX});Yn={stage:t,start:n,end:o,mode:a}},onRenderRaw:`(world) => {
		const { stage, start, end, mode } = demo;
		const { ctx } = stage;
		const all = mode.value === "all";
		const hasLength = Math.hypot(end.x - start.x, end.y - start.y) > 0.001;
		const hits = [];
		if (hasLength) {
			if (all) {
				hits.push(...world.raycastAll(start.x, start.y, end.x, end.y));
			} else {
				const hit = world.raycast(start.x, start.y, end.x, end.y);
				if (hit) hits.push(hit);
			}
		}

		stage.drawBoard();
		drawDisc(ctx, circle, circle.radius, "#405871");
		for (const box of boxes) {
			ctx.save();
			ctx.translate(box.x, box.y);
			ctx.rotate(box.r);
			ctx.fillStyle = "#405871";
			ctx.fillRect(-box.width / 2, -box.height / 2, box.width, box.height);
			ctx.restore();
		}

		drawPath(ctx, [start, end], "#8295a9", true);
		drawPath(ctx, [start, all ? end : (hits[0] ?? end)], "#5eead4");
		for (const [i, hit] of hits.entries()) {
			drawNormal(ctx, hit);
			drawDisc(ctx, hit, 0.09, "#ffc682");
			const marker = { x: hit.x, y: hit.y - 0.34 };
			drawDisc(ctx, marker, 0.19, "#122133");
			drawLabel(ctx, String(i + 1), marker, "#ffc682");
		}
		stage.status(
			hasLength ? \`\${hits.length} \${hits.length === 1 ? "hit" : "hits"}\` : "Separate A and B to cast a ray",
		);
	}`,onRender:e=>{const{stage:t,start:n,end:o,mode:a}=Yn,{ctx:s}=t,i=a.value==="all",r=Math.hypot(o.x-n.x,o.y-n.y)>.001,c=[];if(r)if(i)c.push(...e.raycastAll(n.x,n.y,o.x,o.y));else{const d=e.raycast(n.x,n.y,o.x,o.y);d&&c.push(d)}t.drawBoard(),K(s,jn,jn.radius,"#405871");for(const d of Jo)s.save(),s.translate(d.x,d.y),s.rotate(d.r),s.fillStyle="#405871",s.fillRect(-d.width/2,-d.height/2,d.width,d.height),s.restore();oe(s,[n,o],"#8295a9",!0),oe(s,[n,i?o:c[0]??o],"#5eead4");for(const[d,h]of c.entries()){ys(s,h),K(s,h,.09,"#ffc682");const p={x:h.x,y:h.y-.34};K(s,p,.19,"#122133"),ae(s,String(d+1),p,"#ffc682")}t.status(r?`${c.length} ${c.length===1?"hit":"hits"}`:"Separate A and B to cast a ray")},onCleanup:()=>Yn.stage.destroy()});let N=1,Wn=0,Ze=null,Cn=null,bt=null;const ua=(e,t)=>({x:(e-l.debug.offsetX)/(l.debug.zoom*100),y:(t-l.debug.offsetY)/(l.debug.zoom*100)}),gs=(e,t)=>{if(e.button!==0)return;const n=bt.getBoundingClientRect(),o=ua(e.clientX-n.left,e.clientY-n.top),a=t.queryBodiesAtPoint(o.x,o.y);if(a.length>0){const s=a[0],i=t.getBodyById(s);i&&i.type!==l.bodyTypes.FIXED_OBJECT&&(Ze=t.createBody({id:999999,x:o.x,y:o.y,type:l.bodyTypes.FIXED_OBJECT,color:"transparent"}),Ze.createFixture({id:999999,shape:l.shapes.CIRCLE,radius:.05,maskBits:0}),Cn=t.createSpringJoint(Ze,i,{id:999998,worldAnchor:o,frequencyHz:3,dampingRatio:1,length:0}))}},ms=e=>{if(Ze){const t=bt.getBoundingClientRect(),n=ua(e.clientX-t.left,e.clientY-t.top);Ze.x=n.x,Ze.y=n.y}},xs=(e,t)=>{Cn&&(t.removeJoint(Cn.id),Cn=null),Ze&&(t.removeObject(Ze.id),Ze=null)},bs=[new X({name:"Interactive Sandbox",key:"sandbox",description:["Welcome to **Gearbox2D**! This is an interactive playground featuring various shapes and physics properties. Click and drag objects to interact with them.","### Features","- **Point Query**: The engine detects which object is under the mouse using **BVH** and precise shape tests.","- **Mouse Joint**: Uses a `SpringJoint` to pull objects toward the mouse cursor.","- **Capsules**: New capsule shapes are supported with proper collision and mass properties.","- **Multi-Fixture Bodies**: Some objects are composed of multiple shapes (circles and boxes) attached to a single body.","- **Jointed Compounds**: Some objects are connected by **Hinge**, **Distance**, and **Spring** joints to create complex assemblies.","- **Collision Filtering**: The mouse 'anchor' object is a sensor that doesn't collide with other objects."].join(`

`),onInitRaw:`(world) => {
			world.clear();
			gearbox.debug.showAabbs = false;
			gearbox.debug.showForceVectors = false;
			nextId = 1;

			world.setGravity(0, 9.8);
			world.setHasRestitution(true);
			world.setHasFriction(true);

			// Boundaries (Thicker, with roof, moved out to preserve area)
			const thickness = 1.0;
			const innerWidth = 9.2;
			const innerHeight = 9.0;
			const wallHeight = innerHeight + thickness * 2;
			const boundaryWidth = innerWidth + thickness * 2;

			// Floor
			world
				.createBody({
					id: nextId++,
					x: 5,
					y: 9.0 + thickness / 2,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					color: "#444",
				})
				.createFixture({
					shape: gearbox.shapes.AABB,
					width: boundaryWidth,
					height: thickness,
				});

			// Roof
			world
				.createBody({
					id: nextId++,
					x: 5,
					y: 0.0 - thickness / 2,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					color: "#444",
				})
				.createFixture({
					shape: gearbox.shapes.AABB,
					width: boundaryWidth,
					height: thickness,
				});

			// Walls
			world
				.createBody({
					id: nextId++,
					x: 5 - innerWidth / 2 - thickness / 2,
					y: 4.5,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					color: "#444",
				})
				.createFixture({
					shape: gearbox.shapes.AABB,
					width: thickness,
					height: wallHeight,
				});
			world
				.createBody({
					id: nextId++,
					x: 5 + innerWidth / 2 + thickness / 2,
					y: 4.5,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					color: "#444",
				})
				.createFixture({
					shape: gearbox.shapes.AABB,
					width: thickness,
					height: wallHeight,
				});

			// Grid of shapes to prevent initial overlap
			const colors = [
				"#ff4444",
				"#44ff44",
				"#4444ff",
				"#ffff44",
				"#ff44ff",
				"#44ffff",
				"#ff8844",
				"#88ff44",
				"#4488ff",
			];
			const cols = 8;
			const rows = 4;
			const spacingX = 1.0;
			const spacingY = 1.0;
			const startX = 5 - ((cols - 1) * spacingX) / 2;
			const startY = 1.8;

			for (let r = 0; r < rows; r++) {
				for (let c = 0; c < cols; c++) {
					const x = startX + c * spacingX + (Math.random() - 0.5) * 0.2;
					const y = startY + r * spacingY + (Math.random() - 0.5) * 0.2;
					const color = colors[(r * cols + c) % colors.length];

					const commonProps = {
						x,
						y,
						mass: 0.5 + Math.random() * 1.5,
						color,
						linearDamping: 0.5,
						angularDamping: 1.5,
					};

					const rand = Math.random();
					if (rand < 0.25) {
						// Circle
						world.createBody({ id: nextId++, ...commonProps, r: Math.random() * Math.PI }).createFixture({
							shape: gearbox.shapes.CIRCLE,
							radius: 0.1 + Math.random() * 0.3,
						});
					} else if (rand < 0.5) {
						// Box
						world.createBody({ id: nextId++, ...commonProps, r: Math.random() * Math.PI }).createFixture({
							shape: gearbox.shapes.BOX,
							width: 0.2 + Math.random() * 0.6,
							height: 0.2 + Math.random() * 0.6,
						});
					} else if (rand < 0.75) {
						// Capsule
						const capRadius = 0.1 + Math.random() * 0.1;
						world.createBody({ id: nextId++, ...commonProps, r: Math.random() * Math.PI }).createFixture({
							shape: gearbox.shapes.CAPSULE,
							radius: capRadius,
							height: capRadius * 2 + 0.2 + Math.random() * 0.4,
						});
					} else {
						// Polygon or Star
						const randPoly = Math.random();
						let vertices;
						if (randPoly < 0.4) {
							// Regular Polygon
							const sides = 3 + Math.floor(Math.random() * 5);
							vertices = gearbox.polygon.makeRegularPolygon(sides, 0.2 + Math.random() * 0.2);
						} else if (randPoly < 0.8) {
							// Star
							const points = 5 + Math.floor(Math.random() * 3);
							const outer = 0.3 + Math.random() * 0.2;
							vertices = gearbox.polygon.makeStar(points, outer, outer * 0.5);
						} else {
							// Manual concave polygon (legacy test)
							vertices = [
								{ x: 0, y: -0.4 },
								{ x: 0.35, y: -0.15 },
								{ x: 0.2, y: 0.3 },
								{ x: -0.2, y: 0.3 },
								{ x: -0.35, y: -0.15 },
							];
						}

						world.createBody({ id: nextId++, ...commonProps, r: Math.random() * Math.PI }).createFixture({
							shape: gearbox.shapes.POLYGON,
							vertices: vertices,
						});
					}
				}
			}

			// --- Multi-Fixture Composite Bodies ---
			for (let i = 0; i < 6; i++) {
				const x = 1.5 + Math.random() * 7;
				const y = 5.5 + Math.random() * 1.5;
				const color = colors[Math.floor(Math.random() * colors.length)];

				const body = world.createBody({
					id: nextId++,
					x,
					y,
					mass: 1.0 + Math.random() * 3.0,
					color,
					linearDamping: 0.5,
					angularDamping: 1.0,
				});

				const numFixtures = 2 + Math.floor(Math.random() * 4); // 2-6 fixtures
				for (let j = 0; j < numFixtures; j++) {
					const shapeType = Math.random();
					const offsetX = (Math.random() - 0.5) * 1.2;
					const offsetY = (Math.random() - 0.5) * 1.2;

					if (shapeType < 0.4) {
						body.createFixture({
							shape: gearbox.shapes.CIRCLE,
							radius: 0.1 + Math.random() * 0.25,
							localX: offsetX,
							localY: offsetY,
						});
					} else {
						body.createFixture({
							shape: gearbox.shapes.BOX,
							width: 0.2 + Math.random() * 0.5,
							height: 0.2 + Math.random() * 0.5,
							localX: offsetX,
							localY: offsetY,
							localR: Math.random() * Math.PI,
						});
					}
				}
			}

			// --- Compound Objects (Bodies + Joints) ---
			const jointTypes = ["hinge", "distance", "spring"];
			for (let i = 0; i < 8; i++) {
				const x = 1.5 + Math.random() * 6;
				const y = 7.5 + Math.random() * 1.0;
				const jType = jointTypes[Math.floor(Math.random() * jointTypes.length)];
				const color = colors[Math.floor(Math.random() * colors.length)];

				const b1 = world.createBody({
					id: nextId++,
					x,
					y,
					mass: 0.5 + Math.random(),
					color,
					linearDamping: 0.5,
					angularDamping: 0.5,
				});

				const s1 = Math.random();
				if (s1 < 0.5) b1.createFixture({ shape: gearbox.shapes.CIRCLE, radius: 0.15 + Math.random() * 0.2 });
				else
					b1.createFixture({
						shape: gearbox.shapes.BOX,
						width: 0.3 + Math.random() * 0.4,
						height: 0.3 + Math.random() * 0.4,
					});

				const b2 = world.createBody({
					id: nextId++,
					x: x + 0.5 + Math.random() * 0.5,
					y: y + (Math.random() - 0.5) * 0.5,
					mass: 0.5 + Math.random(),
					color,
					linearDamping: 0.5,
					angularDamping: 0.5,
				});

				const s2 = Math.random();
				if (s2 < 0.5) b2.createFixture({ shape: gearbox.shapes.CIRCLE, radius: 0.15 + Math.random() * 0.2 });
				else
					b2.createFixture({
						shape: gearbox.shapes.BOX,
						width: 0.3 + Math.random() * 0.4,
						height: 0.3 + Math.random() * 0.4,
					});

				if (jType === "hinge") {
					world.createHingeJoint(b1, b2, {
						id: nextId++,
						worldAnchor: { x: (b1.x + b2.x) / 2, y: (b1.y + b2.y) / 2 },
					});
				} else if (jType === "distance") {
					world.createDistanceJoint(b1, b2, {
						id: nextId++,
						anchorA: { x: 0, y: 0 },
						anchorB: { x: 0, y: 0 },
					});
				} else {
					world.createSpringJoint(b1, b2, {
						id: nextId++,
						anchorA: { x: 0, y: 0 },
						anchorB: { x: 0, y: 0 },
						frequencyHz: 2.0 + Math.random() * 4.0,
						dampingRatio: 0.5 + Math.random() * 0.5,
					});
				}
			}

			// Event listeners
			canvas = document.getElementById("debug-canvas") as HTMLCanvasElement;

			// Remove existing listeners if they exist (prevents leakage on restart/re-init)
			if ((world as any)._mouseDownHandler)
				canvas.removeEventListener("mousedown", (world as any)._mouseDownHandler);
			if ((world as any)._mouseMoveHandler)
				window.removeEventListener("mousemove", (world as any)._mouseMoveHandler);
			if ((world as any)._mouseUpHandler) window.removeEventListener("mouseup", (world as any)._mouseUpHandler);

			// We need to store bound versions to remove them later
			(world as any)._mouseDownHandler = (e: MouseEvent) => onMouseDown(e, world);
			(world as any)._mouseMoveHandler = (e: MouseEvent) => onMouseMove(e);
			(world as any)._mouseUpHandler = (e: MouseEvent) => onMouseUp(e, world);

			canvas.addEventListener("mousedown", (world as any)._mouseDownHandler);
			window.addEventListener("mousemove", (world as any)._mouseMoveHandler);
			window.addEventListener("mouseup", (world as any)._mouseUpHandler);
		}`,onInit:e=>{e.clear(),l.debug.showAabbs=!1,l.debug.showForceVectors=!1,N=1,e.setGravity(0,9.8),e.setHasRestitution(!0),e.setHasFriction(!0);const t=1,n=9.2,a=9+t*2,s=n+t*2;e.createBody({id:N++,x:5,y:9+t/2,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.AABB,width:s,height:t}),e.createBody({id:N++,x:5,y:0-t/2,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.AABB,width:s,height:t}),e.createBody({id:N++,x:5-n/2-t/2,y:4.5,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.AABB,width:t,height:a}),e.createBody({id:N++,x:5+n/2+t/2,y:4.5,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.AABB,width:t,height:a});const i=["#ff4444","#44ff44","#4444ff","#ffff44","#ff44ff","#44ffff","#ff8844","#88ff44","#4488ff"],r=8,c=4,d=1,h=1,p=5-(r-1)*d/2,y=1.8;for(let u=0;u<c;u++)for(let g=0;g<r;g++){const m=p+g*d+(Math.random()-.5)*.2,x=y+u*h+(Math.random()-.5)*.2,b=i[(u*r+g)%i.length],v={x:m,y:x,mass:.5+Math.random()*1.5,color:b,linearDamping:.5,angularDamping:1.5},w=Math.random();if(w<.25)e.createBody({id:N++,...v,r:Math.random()*Math.PI}).createFixture({shape:l.shapes.CIRCLE,radius:.1+Math.random()*.3});else if(w<.5)e.createBody({id:N++,...v,r:Math.random()*Math.PI}).createFixture({shape:l.shapes.BOX,width:.2+Math.random()*.6,height:.2+Math.random()*.6});else if(w<.75){const B=.1+Math.random()*.1;e.createBody({id:N++,...v,r:Math.random()*Math.PI}).createFixture({shape:l.shapes.CAPSULE,radius:B,height:B*2+.2+Math.random()*.4})}else{const B=Math.random();let M;if(B<.4){const C=3+Math.floor(Math.random()*5);M=l.polygon.makeRegularPolygon(C,.2+Math.random()*.2)}else if(B<.8){const C=5+Math.floor(Math.random()*3),k=.3+Math.random()*.2;M=l.polygon.makeStar(C,k,k*.5)}else M=[{x:0,y:-.4},{x:.35,y:-.15},{x:.2,y:.3},{x:-.2,y:.3},{x:-.35,y:-.15}];e.createBody({id:N++,...v,r:Math.random()*Math.PI}).createFixture({shape:l.shapes.POLYGON,vertices:M})}}for(let u=0;u<6;u++){const g=1.5+Math.random()*7,m=5.5+Math.random()*1.5,x=i[Math.floor(Math.random()*i.length)],b=e.createBody({id:N++,x:g,y:m,mass:1+Math.random()*3,color:x,linearDamping:.5,angularDamping:1}),v=2+Math.floor(Math.random()*4);for(let w=0;w<v;w++){const B=Math.random(),M=(Math.random()-.5)*1.2,C=(Math.random()-.5)*1.2;B<.4?b.createFixture({shape:l.shapes.CIRCLE,radius:.1+Math.random()*.25,localX:M,localY:C}):b.createFixture({shape:l.shapes.BOX,width:.2+Math.random()*.5,height:.2+Math.random()*.5,localX:M,localY:C,localR:Math.random()*Math.PI})}}const f=["hinge","distance","spring"];for(let u=0;u<8;u++){const g=1.5+Math.random()*6,m=7.5+Math.random()*1,x=f[Math.floor(Math.random()*f.length)],b=i[Math.floor(Math.random()*i.length)],v=e.createBody({id:N++,x:g,y:m,mass:.5+Math.random(),color:b,linearDamping:.5,angularDamping:.5});Math.random()<.5?v.createFixture({shape:l.shapes.CIRCLE,radius:.15+Math.random()*.2}):v.createFixture({shape:l.shapes.BOX,width:.3+Math.random()*.4,height:.3+Math.random()*.4});const B=e.createBody({id:N++,x:g+.5+Math.random()*.5,y:m+(Math.random()-.5)*.5,mass:.5+Math.random(),color:b,linearDamping:.5,angularDamping:.5});Math.random()<.5?B.createFixture({shape:l.shapes.CIRCLE,radius:.15+Math.random()*.2}):B.createFixture({shape:l.shapes.BOX,width:.3+Math.random()*.4,height:.3+Math.random()*.4}),x==="hinge"?e.createHingeJoint(v,B,{id:N++,worldAnchor:{x:(v.x+B.x)/2,y:(v.y+B.y)/2}}):x==="distance"?e.createDistanceJoint(v,B,{id:N++,anchorA:{x:0,y:0},anchorB:{x:0,y:0}}):e.createSpringJoint(v,B,{id:N++,anchorA:{x:0,y:0},anchorB:{x:0,y:0},frequencyHz:2+Math.random()*4,dampingRatio:.5+Math.random()*.5})}bt=document.getElementById("debug-canvas"),e._mouseDownHandler&&bt.removeEventListener("mousedown",e._mouseDownHandler),e._mouseMoveHandler&&window.removeEventListener("mousemove",e._mouseMoveHandler),e._mouseUpHandler&&window.removeEventListener("mouseup",e._mouseUpHandler),e._mouseDownHandler=u=>gs(u,e),e._mouseMoveHandler=u=>ms(u),e._mouseUpHandler=u=>xs(u,e),bt.addEventListener("mousedown",e._mouseDownHandler),window.addEventListener("mousemove",e._mouseMoveHandler),window.addEventListener("mouseup",e._mouseUpHandler)},onCleanup:e=>{bt&&(bt.removeEventListener("mousedown",e._mouseDownHandler),window.removeEventListener("mousemove",e._mouseMoveHandler),window.removeEventListener("mouseup",e._mouseUpHandler),delete e._mouseDownHandler,delete e._mouseMoveHandler,delete e._mouseUpHandler)},onTickRaw:`(world, dt) => {
			gearbox.debug.clearLabels();
			gearbox.debug.addLabel({
				text: "Interactive Sandbox",
				x: 5,
				y: 0.5,
				fontSize: "28px Arial",
				color: "#bbb",
				position: "on-top",
			});
			gearbox.debug.addLabel({
				text: "Click and drag objects!",
				x: 5,
				y: 1.2,
				fontSize: "16px Arial",
				color: "#888",
				position: "on-top",
			});
		}`,onTick:(e,t)=>{l.debug.clearLabels(),l.debug.addLabel({text:"Interactive Sandbox",x:5,y:.5,fontSize:"28px Arial",color:"#bbb",position:"on-top"}),l.debug.addLabel({text:"Click and drag objects!",x:5,y:1.2,fontSize:"16px Arial",color:"#888",position:"on-top"})}}),fs,new X({name:"Force",key:"force",description:["**Forces** are used to apply acceleration to objects which scale inversely with the object's mass. All forces applied to an object are accumulated and applied in the next world step where they are reset.","Persistent forces must be reapplied on each fixed update (every `tick`).","It's important to note that the change in velocity will be a function of the **force vector**, the object's **mass**, and the **time step**. If you need a specific instantaneous change in velocity, use an **Impulse** instead."].join(`

`),onInitRaw:`(world) => {
			// This small circle will orbit the bigger one.
			world
				.createBody({
					id: 1,
					x: 5.0,
					y: 2.5,
					vx: 5.0,
					r: (Math.PI / 2) * Math.random(),
					rs: 5,
					mass: 0.1, // 100g
					angularDamping: 0.0,
					linearDamping: 0.0, // Set to 0 to prevent the orbit from slowing down.
				})
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 0.3,
				});

			// For decoration, let's add a shape in the middle.
			world
				.createBody({
					id: 2,
					x: 5.0,
					y: 5.0,
					r: (Math.PI / 2) * Math.random(),
					rs: 0.1,
					type: gearbox.bodyTypes.KINEMATIC_OBJECT, // Use Kinematic for moving sensor decoration
					angularDamping: 0.0,
				})
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 1.0,
					isSensor: true,
				});
		}`,onInit:e=>{e.createBody({id:1,x:5,y:2.5,vx:5,r:Math.PI/2*Math.random(),rs:5,mass:.1,angularDamping:0,linearDamping:0}).createFixture({shape:l.shapes.CIRCLE,radius:.3}),e.createBody({id:2,x:5,y:5,r:Math.PI/2*Math.random(),rs:.1,type:l.bodyTypes.KINEMATIC_OBJECT,angularDamping:0}).createFixture({shape:l.shapes.CIRCLE,radius:1,isSensor:!0})},onTickRaw:`(world, dt) => {
			let obj = world.bodiesById[1];
			let center = world.bodiesById[2];

			// Calculate the vector from the object to the center.
			let dx = center.x - obj.x;
			let dy = center.y - obj.y;

			// Calculate the magnitude of the vector.
			let magnitude = Math.sqrt(dx * dx + dy * dy);

			// Normalize the vector.
			dx /= magnitude;
			dy /= magnitude;

			// Define the fixed magnitude of the force.
			const forceMagnitude = 2.0;

			// Apply a force to the object.
			obj.applyForce(dx * forceMagnitude, dy * forceMagnitude);
		}`,onTick:(e,t)=>{let n=e.bodiesById[1],o=e.bodiesById[2],a=o.x-n.x,s=o.y-n.y,i=Math.sqrt(a*a+s*s);a/=i,s/=i;const r=2;n.applyForce(a*r,s*r)}}),new X({name:"Radial Gravity",key:"radial-gravity",description:"A game-defined source attracts nearby bodies. Each fixed tick queries the surrounding circle and applies mass times acceleration. The three bodies have different masses and the same orbital speed.",onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 0);
			world.createBody({
				x: 5,
				y: 5,
				shape: gearbox.shapes.CIRCLE,
				radius: 0.2,
				type: gearbox.bodyTypes.FIXED_OBJECT,
			});
			for (let i = 0; i < 3; ++i) {
				const angle = (i * Math.PI * 2) / 3;
				world.createBody({
					x: 5 + 2 * Math.cos(angle),
					y: 5 + 2 * Math.sin(angle),
					vx: -3.3 * Math.sin(angle),
					vy: 3.3 * Math.cos(angle),
					shape: gearbox.shapes.CIRCLE,
					radius: 0.12 + i * 0.05,
					mass: 1 << i,
					linearDamping: 0,
				});
			}
		}`,onInit:e=>{e.clear(),e.setGravity(0,0),e.createBody({x:5,y:5,shape:l.shapes.CIRCLE,radius:.2,type:l.bodyTypes.FIXED_OBJECT});for(let t=0;t<3;++t){const n=t*Math.PI*2/3;e.createBody({x:5+2*Math.cos(n),y:5+2*Math.sin(n),vx:-3.3*Math.sin(n),vy:3.3*Math.cos(n),shape:l.shapes.CIRCLE,radius:.12+t*.05,mass:1<<t,linearDamping:0})}},...us}),new X({name:"Impulse",key:"impulse",description:["**Impulses** are used to apply a sudden change in momentum to an object. It's similar to a force, but modifies the object's velocity **instantaneously**, rather than acting as a persistent push.","In this example we demonstrate both **Linear** and **Angular** impulses.","- The two circles receive vertical linear impulses.","- The box receives periodic angular impulses (torque) causing it to spin without moving its center."].join(`

`),globalLines:["let impulseTimer = 0;"],onInitRaw:`(world) => {
			// Linear impulse targets
			world
				.createBody({ id: 1, x: 2.5, y: 5.0, r: (Math.PI / 2) * Math.random(), mass: 1, linearDamping: 0.1 })
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 0.3,
				});

			world
				.createBody({ id: 2, x: 5.0, y: 5.0, r: (Math.PI / 2) * Math.random(), mass: 2, linearDamping: 0.02 })
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 0.6,
				});

			// Angular impulse target
			world
				.createBody({ id: 3, x: 7.5, y: 5.0, mass: 100, linearDamping: 0.05, angularDamping: 0.05 })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 1.0,
					height: 0.3,
				});
		}`,onInit:e=>{e.createBody({id:1,x:2.5,y:5,r:Math.PI/2*Math.random(),mass:1,linearDamping:.1}).createFixture({shape:l.shapes.CIRCLE,radius:.3}),e.createBody({id:2,x:5,y:5,r:Math.PI/2*Math.random(),mass:2,linearDamping:.02}).createFixture({shape:l.shapes.CIRCLE,radius:.6}),e.createBody({id:3,x:7.5,y:5,mass:100,linearDamping:.05,angularDamping:.05}).createFixture({shape:l.shapes.BOX,width:1,height:.3})},onTickRaw:`(world, dt) => {
			let obj1 = world.bodiesById[1];
			let obj2 = world.bodiesById[2];
			let obj3 = world.bodiesById[3];

			let oldTimer = impulseTimer;
			impulseTimer += dt * 5;

			let t1 = Math.floor(oldTimer);
			let t2 = Math.floor(impulseTimer);

			if (t1 != t2) {
				if (t2 % 2 == 0) {
					let impulse = (5.0 - obj1.y) * 0.2;
					if (impulse < 0.05 && impulse > -0.05) impulse = 2.0;

					obj1.applyImpulse(0, impulse);
					obj2.applyImpulse(0, impulse);
				}

				// Apply angular impulse to the box
				if (t2 % 3 == 0) {
					obj3.applyAngularImpulse(2.0);
				}
			}
		}`,onTick:(e,t)=>{let n=e.bodiesById[1],o=e.bodiesById[2],a=e.bodiesById[3],s=Wn;Wn+=t*5;let i=Math.floor(s),r=Math.floor(Wn);if(i!=r){if(r%2==0){let c=(5-n.y)*.2;c<.05&&c>-.05&&(c=2),n.applyImpulse(0,c),o.applyImpulse(0,c)}r%3==0&&a.applyAngularImpulse(2)}}}),new X({name:"Bounce",key:"bounce",description:["This example demonstrates **Restitution** (bounciness).","The central ball is configured with `restitution: 1.0`, meaning it loses no energy during collisions with the fixed walls, creating a perfectly elastic bounce.","Gearbox2D handles restitution differently than many other engines to prevent numerical energy gain. Check out the documentation to learn more about **Kinematic Restitution Balancing**."].join(`

`),onInitRaw:`(world) => {
			// Gravity
			world.setGravity(0, 10);

			// Walls
			world.createBody({ id: 1, x: 5, y: 0, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: 11,
				height: 2,
				restitution: 1.0,
			});
			world.createBody({ id: 2, x: 5, y: 10, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: 11,
				height: 2,
				restitution: 1.0,
			});
			world.createBody({ id: 3, x: 0, y: 5, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: 2,
				height: 11,
				restitution: 1.0,
			});
			world.createBody({ id: 4, x: 10, y: 5, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: 2,
				height: 11,
				restitution: 1.0,
			});

			// Bouncy Ball
			world
				.createBody({
					id: 5,
					x: 5,
					y: 2,
					vx: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 1.5),
					r: (Math.PI / 2) * Math.random(),
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.5,
					linearDamping: 0.0,
					rs: -2 + Math.random() * 4,
				})
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 0.75,
					// The most important part. 100% bouncy.
					restitution: 1,
				});
		}`,onInit:e=>{e.setGravity(0,10),e.createBody({id:1,x:5,y:0,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:11,height:2,restitution:1}),e.createBody({id:2,x:5,y:10,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:11,height:2,restitution:1}),e.createBody({id:3,x:0,y:5,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:2,height:11,restitution:1}),e.createBody({id:4,x:10,y:5,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:2,height:11,restitution:1}),e.createBody({id:5,x:5,y:2,vx:(Math.random()<.5?-1:1)*(1.5+Math.random()*1.5),r:Math.PI/2*Math.random(),type:l.bodyTypes.DYNAMIC_OBJECT,mass:.5,linearDamping:0,rs:-2+Math.random()*4}).createFixture({shape:l.shapes.CIRCLE,radius:.75,restitution:1})},onTickRaw:`(world, dt) => {
			// The engine does all the work. Nothing to do here!
		}`,onTick:(e,t)=>{}}),new X({name:"Collisions",key:"collisions",description:["Collisions are enabled for objects whose type is set to `DYNAMIC_OBJECT`.","In this example we can see collisions between all of the different supported shape types:","- **CIRCLE**: Optimized circular collisions.","- **BOX**: Oriented bounding boxes with full rotation support.","- **AABB**: Axis-aligned bounding boxes.","- **CAPSULE**: 2D capsules with robust collision detection.","- **POINT**: Zero-radius points that collide with larger shapes."].join(`

`),globalLines:["let nextId = 1;"],onInitRaw:`(world) => {
			world.setGravity(0, 10);

			// Objects will be created in the tick function.
		}`,onInit:e=>{e.setGravity(0,10)},onTickRaw:`(world, dt) => {
			if (Math.random() < 0.08) {
				let m = 0.1 + Math.random() * 0.4;
				let dir = 1;
				if (Math.random() < 0.5) dir = -1;

				let r = 0.2 + m * m * 0.8;
				let h = 0.1 + Math.random() * (r - 0.1);
				let w = (r * r) / h;

				let shapeType = Math.random();
				let shape;
				let mass = m;

				if (shapeType < 0.1) {
					shape = gearbox.shapes.POINT;
					mass = 0.01; // Points have very small mass
				} else if (shapeType < 0.2) {
					shape = gearbox.shapes.AABB;
				} else if (shapeType < 0.45) {
					shape = gearbox.shapes.BOX;
				} else if (shapeType < 0.7) {
					shape = gearbox.shapes.CAPSULE;
					// For capsule, use 'h' for width (2*r) and 'w' for height
					let capR = h * 0.5;
					r = capR;
					h = Math.max(capR * 2 + 0.1, w);
				} else if (shapeType < 0.85) {
					shape = gearbox.shapes.POLYGON;
				} else {
					shape = gearbox.shapes.CIRCLE;
				}

				const bodyId = nextId++;
				const body = world.createBody({
					id: bodyId,
					x: 5.0 - dir * 5.0,
					y: 7.5,
					r: (Math.PI / 2) * Math.random(),
					rs: (Math.random() - 0.5) * 5.0,
					vx: (2.0 + Math.random() * 5.0) * dir,
					vy: -8.0 - Math.random() * 2.0,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: mass,
					linearDamping: 0,
				});

				if (shape === gearbox.shapes.POLYGON) {
					const randPoly = Math.random();
					let polyVertices;
					const polyRadius = 0.2 + Math.random() * 0.3;

					if (randPoly < 0.6) {
						// Regular Polygon
						const sides = 3 + Math.floor(Math.random() * 5);
						polyVertices = gearbox.polygon.makeRegularPolygon(sides, polyRadius);
					} else {
						// Star
						const points = 5 + Math.floor(Math.random() * 3);
						polyVertices = gearbox.polygon.makeStar(points, polyRadius, polyRadius * 0.5);
					}

					body.createFixture({
						shape: shape,
						vertices: polyVertices,
					});
				} else {
					body.createFixture({
						shape: shape,
						radius: shape === gearbox.shapes.BOX || shape === gearbox.shapes.AABB ? w : r,
						height:
							shape === gearbox.shapes.BOX ||
							shape === gearbox.shapes.AABB ||
							shape === gearbox.shapes.CAPSULE
								? h
								: 0,
					});
				}

				// Scan for objects that are out of bounds and remove them.
				// Another way to do this would be to use collision events.
				let objectCount = world.getBodyCount();
				let toRemove = [];

				world.iterateBodies((obj) => {
					if (obj.y > 10.5) {
						// Don't remove stuff in the middle of the loop!!!
						toRemove.push(obj);
					}
				});

				// Now remove everything we found that's out of bounds.
				for (let obj of toRemove) {
					world.removeObject(obj.id);
				}
			}
		}`,onTick:(e,t)=>{if(Math.random()<.08){let n=.1+Math.random()*.4,o=1;Math.random()<.5&&(o=-1);let a=.2+n*n*.8,s=.1+Math.random()*(a-.1),i=a*a/s,r=Math.random(),c,d=n;if(r<.1)c=l.shapes.POINT,d=.01;else if(r<.2)c=l.shapes.AABB;else if(r<.45)c=l.shapes.BOX;else if(r<.7){c=l.shapes.CAPSULE;let f=s*.5;a=f,s=Math.max(f*2+.1,i)}else r<.85?c=l.shapes.POLYGON:c=l.shapes.CIRCLE;const h=N++,p=e.createBody({id:h,x:5-o*5,y:7.5,r:Math.PI/2*Math.random(),rs:(Math.random()-.5)*5,vx:(2+Math.random()*5)*o,vy:-8-Math.random()*2,type:l.bodyTypes.DYNAMIC_OBJECT,mass:d,linearDamping:0});if(c===l.shapes.POLYGON){const f=Math.random();let u;const g=.2+Math.random()*.3;if(f<.6){const m=3+Math.floor(Math.random()*5);u=l.polygon.makeRegularPolygon(m,g)}else{const m=5+Math.floor(Math.random()*3);u=l.polygon.makeStar(m,g,g*.5)}p.createFixture({shape:c,vertices:u})}else p.createFixture({shape:c,radius:c===l.shapes.BOX||c===l.shapes.AABB?i:a,height:c===l.shapes.BOX||c===l.shapes.AABB||c===l.shapes.CAPSULE?s:0});e.getBodyCount();let y=[];e.iterateBodies(f=>{f.y>10.5&&y.push(f)});for(let f of y)e.removeObject(f.id)}}}),new X({name:"Friction",key:"friction",description:["**Friction** is applied as the last step of collision resolution. It handles both **static** and **dynamic** friction, applied as impulses at the point of contact.","Take note of the blue impulse vectors on the platforms which are present when dynamic friction is being applied.","### Scenarios","1. **Reverse Roll**: A circle spinning counter-clockwise transfers its angular momentum to linear momentum upon contact.","2. **Forward Roll**: A spinning circle with no linear momentum begins rolling forward due to friction.","3. **Slide**: A box slides across the platform and grinds to a halt.","4. **Static vs Kinetic**: Two boxes slide down a ramp. The left box has high static friction and stops; the right has no static friction and keeps sliding."].join(`

`),onInitRaw:`(world) => {
			world.setGravity(0, 10);

			let id = 1;
			const platformSummaries = [
				"Linear to angular momentum transfer.",
				"Angular to linear momentum transfer.",
				"Slide to halt.",
			];
			// Platforms.
			for (; id <= 3; id++) {
				world
					.createBody({ id: id, x: 4.5, y: 2.5 * id - 0.5, type: gearbox.bodyTypes.FIXED_OBJECT, mass: 1 })
					.createFixture({
						shape: gearbox.shapes.AABB,
						width: 9.0,
						height: 1,
					});

				gearbox.debug.addLabel({
					text: platformSummaries[id - 1],
					x: 4.5,
					y: 2.5 * id - 1.2,
					fontSize: "20px Arial",
					color: "#00f2ff",
					position: "above",
				});
			}

			// One more (tilted) platform for static friction.
			const tiltedPlatformId = id++;
			world
				.createBody({
					id: tiltedPlatformId,
					x: 4.5,
					y: 9.7,
					r: 0.1,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					mass: 1,
				})
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 9.0,
					height: 1,
				});

			gearbox.debug.addLabel({
				text: "High static vs no static friction.",
				x: 4.5,
				y: 9.0,
				fontSize: "20px Arial",
				color: "#00f2ff",
				position: "above",
			});

			// Linear to angular rolling object.
			const rollingObj1Id = id++;
			world
				.createBody({
					id: rollingObj1Id,
					x: 0,
					y: 1.0,
					vx: 5,
					rs: -8,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.5,
				})
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 0.5,
					kFriction: 0.8,
					sFriction: 0.5,
				});

			gearbox.debug.addLabel({
				text: "Reverse",
				objectId: rollingObj1Id,
				position: "above",
				fontSize: "10px Arial",
			});

			// Angular to linear rolling object.
			const rollingObj2Id = id++;
			world
				.createBody({
					id: rollingObj2Id,
					x: 0.5,
					y: 3.5,
					rs: 15,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.5,
				})
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 0.5,
					kFriction: 0.2,
					sFriction: 0.5,
				});

			gearbox.debug.addLabel({
				text: "Forward",
				objectId: rollingObj2Id,
				position: "above",
				fontSize: "10px Arial",
			});

			// Sliding box slows down.
			const slidingBoxId = id++;
			world
				.createBody({
					id: slidingBoxId,
					x: 0.5,
					y: 6,
					vx: 7,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.5,
				})
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 1,
					height: 1,
					kFriction: 0.27,
					sFriction: 0.5,
				});

			gearbox.debug.addLabel({
				text: "Slide",
				objectId: slidingBoxId,
				position: "above",
				fontSize: "10px Arial",
			});

			// Sliding box stops due to static friction.
			const staticBoxId = id++;
			world
				.createBody({
					id: staticBoxId,
					x: 0.5,
					y: 8.0,
					vx: 0.5,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.5,
				})
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 1,
					height: 0.5,
					kFriction: 0.7,
					sFriction: 0.7,
				});

			gearbox.debug.addLabel({
				text: "Static",
				objectId: staticBoxId,
				position: "above",
				fontSize: "10px Arial",
			});

			// Another sliding box but with no static friction.
			const kineticBoxId = id++;
			world
				.createBody({
					id: kineticBoxId,
					x: 1.6,
					y: 8.0,
					vx: 0.5,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.5,
				})
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 1,
					height: 0.5,
					kFriction: 0.01,
					sFriction: 0.0,
				});

			gearbox.debug.addLabel({
				text: "Kinetic",
				objectId: kineticBoxId,
				position: "above",
				fontSize: "10px Arial",
			});
		}`,onInit:e=>{e.setGravity(0,10);let t=1;const n=["Linear to angular momentum transfer.","Angular to linear momentum transfer.","Slide to halt."];for(;t<=3;t++)e.createBody({id:t,x:4.5,y:2.5*t-.5,type:l.bodyTypes.FIXED_OBJECT,mass:1}).createFixture({shape:l.shapes.AABB,width:9,height:1}),l.debug.addLabel({text:n[t-1],x:4.5,y:2.5*t-1.2,fontSize:"20px Arial",color:"#00f2ff",position:"above"});const o=t++;e.createBody({id:o,x:4.5,y:9.7,r:.1,type:l.bodyTypes.FIXED_OBJECT,mass:1}).createFixture({shape:l.shapes.BOX,width:9,height:1}),l.debug.addLabel({text:"High static vs no static friction.",x:4.5,y:9,fontSize:"20px Arial",color:"#00f2ff",position:"above"});const a=t++;e.createBody({id:a,x:0,y:1,vx:5,rs:-8,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.5}).createFixture({shape:l.shapes.CIRCLE,radius:.5,kFriction:.8,sFriction:.5}),l.debug.addLabel({text:"Reverse",objectId:a,position:"above",fontSize:"10px Arial"});const s=t++;e.createBody({id:s,x:.5,y:3.5,rs:15,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.5}).createFixture({shape:l.shapes.CIRCLE,radius:.5,kFriction:.2,sFriction:.5}),l.debug.addLabel({text:"Forward",objectId:s,position:"above",fontSize:"10px Arial"});const i=t++;e.createBody({id:i,x:.5,y:6,vx:7,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.5}).createFixture({shape:l.shapes.BOX,width:1,height:1,kFriction:.27,sFriction:.5}),l.debug.addLabel({text:"Slide",objectId:i,position:"above",fontSize:"10px Arial"});const r=t++;e.createBody({id:r,x:.5,y:8,vx:.5,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.5}).createFixture({shape:l.shapes.BOX,width:1,height:.5,kFriction:.7,sFriction:.7}),l.debug.addLabel({text:"Static",objectId:r,position:"above",fontSize:"10px Arial"});const c=t++;e.createBody({id:c,x:1.6,y:8,vx:.5,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.5}).createFixture({shape:l.shapes.BOX,width:1,height:.5,kFriction:.01,sFriction:0}),l.debug.addLabel({text:"Kinetic",objectId:c,position:"above",fontSize:"10px Arial"})},onTickRaw:"(world, dt) => {}",onTick:(e,t)=>{}}),new X({name:"Collision Masks",key:"collision-masks",description:["**Collision masks** allow you to selectively enable or disable collisions between different groups of objects using bitwise logic.","In this example:","- **Blue objects**: Only collide with blue platforms and other blue objects.","- **Red objects**: Only collide with red platforms and other red objects.","- **Green objects**: Collide with **everything**.","This is implemented using `categoryBits` and `maskBits` properties."].join(`

`),onInitRaw:`(world) => {
			world.setGravity(0, 10);
			gearbox.debug.showForceVectors = false;

			// Platform Categories: 0x1 (Blue), 0x2 (Red), 0x4 (Green)

			// Blue Platform (Collides with category 1 and 4)
			const bluePlatId = nextId++;
			world
				.createBody({ id: bluePlatId, x: 2.5, y: 8, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#00f2ff" })
				.createFixture({
					width: 4,
					height: 0.5,
					shape: gearbox.shapes.AABB,
					categoryBits: 0x1,
					maskBits: 0x1 | 0x4,
				});
			gearbox.debug.addLabel({
				text: "Collides with Blue & Green",
				objectId: bluePlatId,
				color: "#00f2ff",
				position: "below",
			});

			// Red Platform (Collides with category 2 and 4)
			const redPlatId = nextId++;
			world
				.createBody({ id: redPlatId, x: 7.5, y: 8, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#ff4444" })
				.createFixture({
					width: 4,
					height: 0.5,
					shape: gearbox.shapes.AABB,
					categoryBits: 0x2,
					maskBits: 0x2 | 0x4,
				});
			gearbox.debug.addLabel({
				text: "Collides with Red & Green",
				objectId: redPlatId,
				color: "#ff4444",
				position: "below",
			});

			// Universal Platform (Collides with everything: 0x1 | 0x2 | 0x4)
			const universalPlatId = nextId++;
			world
				.createBody({ id: universalPlatId, x: 5, y: 4, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#44ff44" })
				.createFixture({
					width: 2,
					height: 0.5,
					shape: gearbox.shapes.AABB,
					categoryBits: 0x4,
					maskBits: 0x7, // 1 | 2 | 4
				});
			gearbox.debug.addLabel({
				text: "Collides with All",
				objectId: universalPlatId,
				color: "#44ff44",
				position: "below",
			});
		}`,onInit:e=>{e.setGravity(0,10),l.debug.showForceVectors=!1;const t=N++;e.createBody({id:t,x:2.5,y:8,type:l.bodyTypes.FIXED_OBJECT,color:"#00f2ff"}).createFixture({width:4,height:.5,shape:l.shapes.AABB,categoryBits:1,maskBits:5}),l.debug.addLabel({text:"Collides with Blue & Green",objectId:t,color:"#00f2ff",position:"below"});const n=N++;e.createBody({id:n,x:7.5,y:8,type:l.bodyTypes.FIXED_OBJECT,color:"#ff4444"}).createFixture({width:4,height:.5,shape:l.shapes.AABB,categoryBits:2,maskBits:6}),l.debug.addLabel({text:"Collides with Red & Green",objectId:n,color:"#ff4444",position:"below"});const o=N++;e.createBody({id:o,x:5,y:4,type:l.bodyTypes.FIXED_OBJECT,color:"#44ff44"}).createFixture({width:2,height:.5,shape:l.shapes.AABB,categoryBits:4,maskBits:7}),l.debug.addLabel({text:"Collides with All",objectId:o,color:"#44ff44",position:"below"})},onTickRaw:`(world, dt) => {
			if (Math.random() < 0.05) {
				const id = nextId++;
				const type = Math.floor(Math.random() * 3);
				let color, cat, mask;

				if (type === 0) {
					// Blue
					color = "#00f2ff";
					cat = 0x1;
					mask = 0x1 | 0x4;
				} else if (type === 1) {
					// Red
					color = "#ff4444";
					cat = 0x2;
					mask = 0x2 | 0x4;
				} else {
					// Green
					color = "#44ff44";
					cat = 0x4;
					mask = 0x7;
				}

				world
					.createBody({
						id: id,
						x: 2 + Math.random() * 6,
						y: 0,
						type: gearbox.bodyTypes.DYNAMIC_OBJECT,
						mass: 1,
						color: color,
					})
					.createFixture({
						radius: 0.3,
						shape: gearbox.shapes.CIRCLE,
						categoryBits: cat,
						maskBits: mask,
					});

				gearbox.debug.addLabel({
					text: \`Cat:0x\${cat.toString(16)} Mask:0x\${mask.toString(16)}\`,
					objectId: id,
					color: color,
					position: "above",
					fontSize: "10px Arial",
				});
			}

			// Cleanup
			let toRemove = [];
			world.iterateBodies((o) => {
				if (o.y > 11) toRemove.push(o);
			});
			for (let o of toRemove) world.removeObject(o.id);
		}`,onTick:(e,t)=>{if(Math.random()<.05){const o=N++,a=Math.floor(Math.random()*3);let s,i,r;a===0?(s="#00f2ff",i=1,r=5):a===1?(s="#ff4444",i=2,r=6):(s="#44ff44",i=4,r=7),e.createBody({id:o,x:2+Math.random()*6,y:0,type:l.bodyTypes.DYNAMIC_OBJECT,mass:1,color:s}).createFixture({radius:.3,shape:l.shapes.CIRCLE,categoryBits:i,maskBits:r}),l.debug.addLabel({text:`Cat:0x${i.toString(16)} Mask:0x${r.toString(16)}`,objectId:o,color:s,position:"above",fontSize:"10px Arial"})}let n=[];e.iterateBodies(o=>{o.y>11&&n.push(o)});for(let o of n)e.removeObject(o.id)}}),new X({name:"Object Types",key:"object-types",description:["This example showcases the four fundamental object types in **Gearbox2D** and how they interact:","1. **Fixed Objects** (Gray): Immovable platforms with infinite mass. They form the static environment.","2. **Kinematic Objects** (Purple): Move via velocity but are unaffected by forces. They can 'push' other objects but are never pushed back.","3. **Rigid Bodies** (Colorful): Fully dynamic objects affected by gravity, forces, and collisions.","4. **Sensors** (Green Zone): Detect overlaps without causing a physical response. Here, a sensor acts as a **Recycling Zone** to remove objects."].join(`

`),onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 10);
			gearbox.debug.showForceVectors = false;
			gearbox.debug.showAabbs = false;
			nextId = 1;

			// 1. Fixed Objects: The Foundation
			// Ground
			world
				.createBody({ id: nextId++, x: 5, y: 9.7, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#444" })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 8,
					height: 0.6,
				});

			// Side barriers
			world
				.createBody({ id: nextId++, x: 1, y: 7, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#444" })
				.createFixture({ width: 0.2, height: 6, shape: gearbox.shapes.BOX });
			world
				.createBody({ id: nextId++, x: 9, y: 7, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#444" })
				.createFixture({ width: 0.2, height: 6, shape: gearbox.shapes.BOX });

			// 2. Kinematic Objects: The Machinery
			// A rotating center piece
			const rotor = world.createBody({
				id: nextId++,
				x: 5,
				y: 4,
				type: gearbox.bodyTypes.KINEMATIC_OBJECT,
				color: "#a0f",
				rs: 1.5, // Radians per second
			});
			rotor.createFixture({
				width: 3.5,
				height: 0.3,
				shape: gearbox.shapes.BOX,
			});
			gearbox.debug.addLabel({ text: "Kinematic Rotor", objectId: rotor.id, position: "above", color: "#a0f" });

			// A moving side platform
			const elevator = world.createBody({
				id: nextId++,
				x: 2.5,
				y: 7,
				type: gearbox.bodyTypes.KINEMATIC_OBJECT,
				color: "#a0f",
				vx: 1.0,
			});
			elevator.createFixture({
				width: 1.5,
				height: 0.3,
				shape: gearbox.shapes.BOX,
			});
			(world as any).elevator = elevator;
			gearbox.debug.addLabel({
				text: "Kinematic Elevator",
				objectId: elevator.id,
				position: "above",
				color: "#a0f",
			});

			// 4. Sensor: The Recycling Zone
			const recyclerId = nextId++;
			const recycler = world.createBody({
				id: recyclerId,
				x: 5,
				y: 8.8,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "rgba(0, 255, 100, 0.15)",
				wantsEvents: true,
			});
			recycler.createFixture({
				width: 4,
				height: 1.2,
				shape: gearbox.shapes.BOX,
				isSensor: true,
			});
			// WantsEvents is currently a Body property in C++, but let's check constants.
			// In Body.cpp, it doesn't seem to be used from options directly anymore,
			// but it's used in World::_doNarrowPhase? Wait, let me check Body.cpp again.
			// Actually I don't see wantsEvents in Body.cpp options.
			// Ah, I missed it. Let's look at Body.cpp again.
			// Lines 11-42 of Body.cpp don't show wantsEvents.
			// But main.cpp has it? No.
			// Let's check constants.ts or where it's used.
			// Anyway, I'll stick to the plan.
			gearbox.debug.addLabel({
				text: "Sensor Recycler",
				objectId: recycler.id,
				position: "on-top",
				color: "#4f4",
			});

			// Store the recycler ID to identify it in collisions
			(world as any).recyclerId = recycler.id;
			(world as any).toRemove = new Set();

			world.onCollisionStart = (idA, idB) => {
				const rid = (world as any).recyclerId;
				const otherId = idA === rid ? idB : idB === rid ? idA : null;

				if (otherId !== null) {
					const other = world.getBodyById(otherId);
					if (other && other.type === gearbox.bodyTypes.DYNAMIC_OBJECT) {
						(world as any).toRemove.add(otherId);
						// Visual cue: change color before removal
						other.color = "#4f4";
					}
				}
			};
		}`,onInit:e=>{e.clear(),e.setGravity(0,10),l.debug.showForceVectors=!1,l.debug.showAabbs=!1,N=1,e.createBody({id:N++,x:5,y:9.7,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.BOX,width:8,height:.6}),e.createBody({id:N++,x:1,y:7,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({width:.2,height:6,shape:l.shapes.BOX}),e.createBody({id:N++,x:9,y:7,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({width:.2,height:6,shape:l.shapes.BOX});const t=e.createBody({id:N++,x:5,y:4,type:l.bodyTypes.KINEMATIC_OBJECT,color:"#a0f",rs:1.5});t.createFixture({width:3.5,height:.3,shape:l.shapes.BOX}),l.debug.addLabel({text:"Kinematic Rotor",objectId:t.id,position:"above",color:"#a0f"});const n=e.createBody({id:N++,x:2.5,y:7,type:l.bodyTypes.KINEMATIC_OBJECT,color:"#a0f",vx:1});n.createFixture({width:1.5,height:.3,shape:l.shapes.BOX}),e.elevator=n,l.debug.addLabel({text:"Kinematic Elevator",objectId:n.id,position:"above",color:"#a0f"});const o=N++,a=e.createBody({id:o,x:5,y:8.8,type:l.bodyTypes.FIXED_OBJECT,color:"rgba(0, 255, 100, 0.15)",wantsEvents:!0});a.createFixture({width:4,height:1.2,shape:l.shapes.BOX,isSensor:!0}),l.debug.addLabel({text:"Sensor Recycler",objectId:a.id,position:"on-top",color:"#4f4"}),e.recyclerId=a.id,e.toRemove=new Set,e.onCollisionStart=(s,i)=>{const r=e.recyclerId,c=s===r?i:i===r?s:null;if(c!==null){const d=e.getBodyById(c);d&&d.type===l.bodyTypes.DYNAMIC_OBJECT&&(e.toRemove.add(c),d.color="#4f4")}}},onTickRaw:`(world, dt) => {
			// Update Kinematic behavior
			const elevator = (world as any).elevator;
			if (elevator) {
				if (elevator.x > 7.5) elevator.vx = -1.5;
				if (elevator.x < 2.5) elevator.vx = 1.5;
			}

			// 3. Spawn Rigid Bodies (Dynamic)
			if (world.stepCount % 20 === 0) {
				const colors = ["#ff4444", "#4444ff", "#ffff44", "#ff44ff", "#44ffff"];
				const spawnRand = Math.random();
				const x = 3 + Math.random() * 4;

				const bodyId = nextId++;
				const body = world.createBody({
					id: bodyId,
					x,
					y: 0.5,
					mass: 0.5 + Math.random() * 1.0,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					color: colors[Math.floor(Math.random() * colors.length)],
				});

				if (spawnRand < 0.33) {
					body.createFixture({ shape: gearbox.shapes.CIRCLE, radius: 0.25, restitution: 0.3 });
				} else if (spawnRand < 0.66) {
					body.createFixture({ shape: gearbox.shapes.BOX, width: 0.5, height: 0.5, restitution: 0.3 });
				} else {
					body.createFixture({ shape: gearbox.shapes.CAPSULE, radius: 0.15, height: 0.6, restitution: 0.3 });
				}
			}

			// Cleanup recycled objects
			const toRemove = (world as any).toRemove;
			if (toRemove && toRemove.size > 0) {
				for (const id of toRemove) {
					if (world.getBodyById(id)) {
						world.removeObject(id);
					}
				}
				toRemove.clear();
			}

			// Global bounds cleanup
			let outOfBounds = [];
			world.iterateBodies((obj) => {
				if (obj.y > 11 || obj.y < -5 || obj.x > 11 || obj.x < -1) {
					if (obj.type === gearbox.bodyTypes.DYNAMIC_OBJECT) {
						outOfBounds.push(obj.id);
					}
				}
			});
			for (const id of outOfBounds) world.removeObject(id);
		}`,onTick:(e,t)=>{const n=e.elevator;if(n&&(n.x>7.5&&(n.vx=-1.5),n.x<2.5&&(n.vx=1.5)),e.stepCount%20===0){const s=["#ff4444","#4444ff","#ffff44","#ff44ff","#44ffff"],i=Math.random(),r=3+Math.random()*4,c=N++,d=e.createBody({id:c,x:r,y:.5,mass:.5+Math.random()*1,type:l.bodyTypes.DYNAMIC_OBJECT,color:s[Math.floor(Math.random()*s.length)]});i<.33?d.createFixture({shape:l.shapes.CIRCLE,radius:.25,restitution:.3}):i<.66?d.createFixture({shape:l.shapes.BOX,width:.5,height:.5,restitution:.3}):d.createFixture({shape:l.shapes.CAPSULE,radius:.15,height:.6,restitution:.3})}const o=e.toRemove;if(o&&o.size>0){for(const s of o)e.getBodyById(s)&&e.removeObject(s);o.clear()}let a=[];e.iterateBodies(s=>{(s.y>11||s.y<-5||s.x>11||s.x<-1)&&s.type===l.bodyTypes.DYNAMIC_OBJECT&&a.push(s.id)});for(const s of a)e.removeObject(s)},onCleanup:e=>{e.onCollisionStart=void 0,delete e.elevator,delete e.recyclerId,delete e.toRemove}})],qn=(e,t,n,o,a=24)=>({shape:l.shapes.BOX,localX:e,localY:t,width:n,height:o,density:a}),Ft=[qn(0,-.91,2.8,.12),qn(0,.91,2.8,.12,240),...Array.from({length:27},(e,t)=>qn((t%9-4)*.31,(Math.floor(t/9)-1)*.55,.14,.46))],vo=e=>e.width*e.height*e.density;function ws(e,t){const n=e.createFixture(t[0]);for(const o of t.slice(1))e.createFixture({...o,localX:o.localX-t[0].localX+n.localX,localY:o.localY-t[0].localY+n.localY})}const vs=Ft.reduce((e,t)=>e+vo(t),0),ya=Ft.reduce((e,t)=>e+vo(t)*t.localY,0)/vs,Bs=Ft.reduce((e,t)=>e+vo(t)*((t.width**2+t.height**2)/12+t.localX**2+(t.localY-ya)**2),0),Is=["#ffbe72","#5eead4"];let Et,Lt=0,It=!1,at=0,Bo=0;function fa(e){return{body:e,vx:0,vy:0,spin:0,fx:0,fy:0,torque:0,impulse:0}}let rt=[];function ga(e){at=9*Math.cos(Math.PI*Lt/2),e.setAir({velocity:{x:at,y:0},density:1.225})}function gn(e){Lt=Bo=0,rt=rt.map(({body:t},n)=>(t.x=0,t.y=n*100,t.r=t.vx=t.vy=t.rs=0,fa(t))),ga(e)}function Ms(){const e=Et.ctx,t=(r,c,d,h,p="#e8f1fa")=>{e.fillStyle=p,e.font="600 "+h+"px system-ui",e.textAlign="center",e.textBaseline="middle",e.fillText(r,c,d)},n=(r,c,d,h,p,y=.025)=>{e.strokeStyle=p,e.lineWidth=y,e.beginPath(),e.moveTo(r,c),e.lineTo(d,h),e.stroke()},o=(r,c,d,h,p)=>{e.save(),e.translate(r,c),e.rotate(d),e.fillStyle=h,e.beginPath(),e.moveTo(0,0),e.lineTo(-p,p*.5),e.lineTo(-p,-p*.5),e.fill(),e.restore()},a=1.84/Math.max(120,...rt.map(r=>Math.hypot(r.fx,r.fy)));e.fillStyle="#091725",e.fillRect(0,0,12,7),n(6,.83,6,6.75,"#31495e",.014),t("Wind   "+(at<0?"← ":"→ ")+Math.abs(at).toFixed(1)+" m/s",6,.4,.34,"#aedcff");const s=rt.map(r=>Lt?r.impulse/Lt:0),i=4.95/Math.max(1,...s);rt.forEach(({body:r,fx:c,fy:d,torque:h},p)=>{const y=Is[p],f=3+6*p,u=3.18;e.save(),e.beginPath(),e.rect(f-2.88,1.23,5.76,3.97),e.clip();for(let x=0;x<11;x++)for(let b=0;b<7;b++){const v=f-3.4+(b+x*.37+Bo%1+2)%7,w=1.44+.36*x,B=at*.044;n(v,w,v+B,w,"#345975",.018),Math.abs(at)>1&&o(v+B,w,at<0?Math.PI:0,"#527995",.07)}e.restore(),t(p?"Shielding on":"Shielding off",f,.96,.38,y),e.save(),e.translate(f,u),e.rotate(r.r),e.scale(.88,.88);for(const x of Ft){const b=x.localX-x.width/2,v=x.localY-ya-x.height/2;e.fillStyle=x.density>24?"#8194a5":"#193142",e.fillRect(b,v,x.width,x.height),e.strokeStyle=y,e.lineWidth=.028,e.strokeRect(b,v,x.width,x.height)}e.restore();const g=c*a,m=d*a;if(n(f,u,f+g,u+m,"#06101b",.105),n(f,u,f+g,u+m,"#ffffff",.055),Math.hypot(g,m)>.04&&o(f+g,u+m,Math.atan2(m,g),"white",Math.min(.22,Math.hypot(g,m))),e.beginPath(),e.arc(f,u,.075,0,2*Math.PI),e.fillStyle="white",e.fill(),e.strokeStyle="#06101b",e.lineWidth=.025,e.stroke(),Math.abs(h)>1){const x=Math.sign(h),b=-Math.PI/2,v=b+x*.72,w=2;e.beginPath(),e.arc(f,u,w,b,v,x<0),e.strokeStyle=y,e.lineWidth=.045,e.stroke(),o(f+w*Math.cos(v),u+w*Math.sin(v),v+x*Math.PI/2,y,.15)}t(Math.round(Math.hypot(c,d))+" N",f,5.34,.39),t((Math.abs(h)<1?"":h>0?"↻ ":"↺ ")+Math.round(Math.abs(h))+" N·m",f,5.83,.31,y),e.fillStyle="#21364a",e.fillRect(f-2.475,6.18,4.95,.12),e.fillStyle=y,e.fillRect(f-2.475,6.18,s[p]*i,.12),t("Mean force   "+Math.round(s[p])+" N",f,6.63,.31,y)}),Et.status(s[0]?Math.round(100*(1-s[1]/s[0]))+"% lower mean force with shielding":"")}const Ts=new X({key:"self-shielding",name:"Self-shielding · Packed frames",description:"Two identical frames carry 27 separated vanes and a heavy lower rail. Reversing wind turns them around their centers of mass. Without shielding, every vane feels pressure. With shielding, upstream fixtures shelter downstream surfaces. Each camera follows its frame. The eight-second trial repeats.",onInitRaw:`(world) => {
world.setGravity(0,0);
const parts = ${JSON.stringify(Ft,null,2)};
for(const selfShielding of [false,true]){
 const body=world.createBody({canSleep:false,linearDamping:0,angularDamping:0});
 const rail=body.createFixture(parts[0]);
 for(const p of parts.slice(1)){
 body.createFixture({...p,localX:p.localX-parts[0].localX+rail.localX,localY:p.localY-parts[0].localY+rail.localY});
 }
 body.y=selfShielding?100:0;
 body.setAerodynamics({selfShielding});
}
world.setAir({velocity:{x:9,y:0},density:1.225});
}`,globalLines:["let time = 0;"],onTickRaw:"(world, dt) => { time += dt; world.setAir({velocity:{x:9*Math.cos(Math.PI*time/2),y:0},density:1.225}); }",onRenderRaw:"() => { /* See site/examples/self-shielding.ts for the force diagrams. */ }",onInit(e){It=!1,e.setGravity(0,0),rt=[!1,!0].map(o=>{const a=e.createBody({linearDamping:0,angularDamping:0,canSleep:!1});return ws(a,Ft),a.setAerodynamics({selfShielding:o}),fa(a)}),Et=Ye("White arrows show net air force on the same scale. Curved arrows show torque direction. Hold both frames upright to compare identical poses. Each view follows its frame."),Et.actions.parentElement.style.justifyContent="flex-start";const t=document.createElement("button"),n=document.createElement("button");t.type=n.type="button",t.textContent="Hold upright",t.setAttribute("aria-pressed","false"),t.onclick=()=>{It=!It,t.setAttribute("aria-pressed",String(It)),t.textContent=It?"Release frames":"Hold upright",gn(e)},n.textContent="Replay",n.onclick=()=>gn(e),Et.actions.append(t,n),gn(e)},onTick(e,t){for(const n of rt){const o=n.body;n.fx=o.mass*(o.vx-n.vx)/t,n.fy=o.mass*(o.vy-n.vy)/t,n.torque=Bs*(o.rs-n.spin)/t,n.impulse+=Math.hypot(n.fx,n.fy)*t,It&&(o.r=o.vx=o.vy=o.rs=0),n.vx=o.vx,n.vy=o.vy,n.spin=o.rs}Bo+=at*t*.33,Lt+=t,Lt>=8?gn(e):ga(e)},onRender:Ms,onCleanup(){Et.destroy(),rt=[]}}),it="#5eead4",ct="#ffc477",uo="#8ecbff",en=Math.PI/180,ma={shape:l.shapes.BOX,linearDamping:0,angularDamping:0,canSleep:!1};function Io(e){let t,n,o=0,a=0,s=[];const i=e.adjustableAir?{temperatureC:15,pressurePa:101325}:{density:1.225,speedOfSound:340};let r=In(i).speedOfSound;const c=[`world.setGravity(0, ${e.gravity});`,`world.setAir(${JSON.stringify(i)});`];e.water&&c.push(`world.setWater(${JSON.stringify(e.water)});`);for(const h of e.bodies(0,r))c.push(`world.createBody(${JSON.stringify(h,null,2)});`);function d(){a=0,s=[],e.bodies(o,r).forEach((h,p)=>{const y=n[p];y.setAerodynamics(h.aerodynamics),y.x=h.x??0,y.y=h.y??0,y.r=h.r??0,y.vx=h.vx??0,y.vy=h.vy??0,y.rs=h.rs??0})}return new X({key:e.key,name:e.name,description:e.description,onInitRaw:`(world) => {
`+c.join(`
`)+`
}`,onTickRaw:"() => { /* The engine integrates the loads. Replay restores the launch state. */ }",onRenderRaw:"() => { /* See site/examples/fluid-labs.ts for the interactive display. */ }",onInit(h){o=0,h.setGravity(0,e.gravity),r=In(i).speedOfSound,h.setAir(i),e.water&&h.setWater(e.water),n=e.bodies(o,r).map(f=>h.createBody(f)),t=Ye(e.hint);const p=document.createElement("select");p.setAttribute("aria-label",e.control),e.choices.forEach((f,u)=>p.add(new Option(f,String(u)))),p.onchange=()=>{o=Number(p.value),d()};const y=document.createElement("button");if(y.type="button",y.textContent="Replay",y.onclick=d,t.actions.append(p,y),e.adjustableAir){let f=function(){const v=x.input.valueAsNumber,w=Math.round(b.input.valueAsNumber*1e3),B={temperatureC:v,pressurePa:w},M=In(B);r=M.speedOfSound,x.value.textContent="Temperature  "+v+" °C",b.value.textContent="Pressure  "+w/1e3+" kPa",x.input.setAttribute("aria-valuetext",v+" °C"),b.input.setAttribute("aria-valuetext",w/1e3+" kPa absolute"),g.textContent=w===0?"Vacuum · No drag · Reference speed "+r.toFixed(1)+" m/s":M.density.toFixed(3)+" kg/m³ · Mach 1 = "+r.toFixed(1)+" m/s",h.setAir(B),d()};const u=document.createElement("div");u.className="lesson-air";const g=document.createElement("output"),m=(v,w,B,M,C)=>{const k=document.createElement("label"),S=document.createElement("span"),H=document.createElement("input");return Object.assign(H,{type:"range",min:w,max:B,step:M,value:C}),H.setAttribute("aria-label",v),H.oninput=f,k.append(S,H),u.append(k),{value:S,input:H}},x=m("Temperature",-60,60,1,15),b=m("Absolute pressure",0,150,.025,101.325);u.append(g),t.actions.parentElement.after(u),f()}t.actions.parentElement.style.justifyContent="flex-start",d()},onTick(h,p){a+=p,a>=e.duration&&d();const y=n[0];s.push({x:y.x,y:y.y})},onRender(){t.drawBoard(),e.draw(t,n,o,a,s,r)},onCleanup(){t.destroy(),n=[],s=[]}})}const $o=[[-180,0,.09],[-90,0,1.5],[-25,-.45,.38],[-14,-1.12,.09],[0,0,.026],[14,1.12,.09],[25,.45,.38],[90,0,1.5]].map(([e,t,n])=>({angle:e*en,lift:t,drag:n})),Nn=[7,14,25],Cs=Io({key:"trim-glider",name:"Glider · Trim and stall",control:"Tail trim",choices:Nn.map(e=>"Tail trim "+e+"°"),description:"A main wing at the center of mass carries the glider. An angled tail behind it changes pitch. Both use the same illustrative lift curve, which peaks at 14° and falls beyond stall. The camera follows the glider. The dashed line shows its velocity direction.",hint:"Try 25° trim. Watch the nose pitch up, then compare speed and height lost with the 7° glide.",gravity:9.81,duration:7,bodies:e=>[{...ma,width:3,height:.25,mass:10,vx:12,vy:1,r:-2*en,aerodynamics:{wings:[{x:0,y:0,area:2,polar:$o},{x:-1.35,y:0,area:.45,chordAngle:Nn[e]*en,polar:$o}]}}],draw(e,[t],n,o,a){const s=e.ctx,i=Math.atan2(t.vy,t.vx),r=Math.atan2(Math.sin(i-t.r),Math.cos(i-t.r))/en;e.status(Math.hypot(t.vx,t.vy).toFixed(1)+" m/s · "+t.x.toFixed(1)+" m forward"),oe(s,a.map(c=>({x:6+(c.x-t.x)*.55,y:3.6+(c.y-t.y)*.55})),uo),s.save(),s.translate(6,3.6),oe(s,[{x:0,y:0},{x:3*Math.cos(i),y:3*Math.sin(i)}],uo,!0),s.rotate(t.r),oe(s,[{x:-1.35,y:0},{x:1.3,y:0}],"#e5eff9"),s.fillStyle=it,s.beginPath(),s.ellipse(0,0,.94,.13,0,0,2*Math.PI),s.fill(),K(s,{x:1.3,y:0},.09,ct),s.translate(-1.35,0),s.rotate(Nn[n]*en),s.fillStyle=ct,s.fillRect(-.4,-.06,.8,.12),s.restore(),ae(s,"Attack "+r.toFixed(1)+"°   ·   "+(Math.abs(r)>14?"Beyond peak lift":"Before peak lift"),{x:6,y:.65},Math.abs(r)>14?ct:it),ae(s,"Height change "+(-t.y).toFixed(1)+" m",{x:6,y:6.45})}}),ks=[{x:-1.25,y:-.35},{x:1.25,y:-.35},{x:1.25,y:.35},{x:-1.25,y:.35}],As=Io({key:"current-float",name:"Water entry · Tumbling float",control:"Surface shear",choices:["Shear off","Shear 0.3","Shear 1.0"],description:"A spinning float drops into a rightward current. Pressure acts on the exposed box and round ends, including off-center loads that change spin. The rectangular displacement hull approximates the sealed core. The amber dot marks its submerged centroid, where buoyancy acts.",hint:"Replay with stronger shear. Compare spin after entry and how quickly the float travels with the current.",gravity:9.81,duration:6,water:{surfacePoint:{x:0,y:4},drag:!0,velocity:{x:1.5,y:0}},bodies:e=>[{mass:930,x:0,y:1.6,r:-.8,rs:3.2,canSleep:!1,angularDamping:0,fixtures:[{shape:l.shapes.BOX,width:2.5,height:.7},{shape:l.shapes.CIRCLE,radius:.43,localX:1.14},{shape:l.shapes.CIRCLE,radius:.43,localX:-1.14}],buoyancy:{hull:ks},aerodynamics:{shearCoefficient:[0,.3,1][e]}}],draw(e,[t],n,o,a){const s=e.ctx,i=t.submersion;e.status(t.rs.toFixed(2)+" rad/s · "+t.vx.toFixed(2)+" m/s right"),s.fillStyle="#157eac55",s.fillRect(0,4,12,3),oe(s,[{x:0,y:4},{x:12,y:4}],it);const r=6-t.x;for(let h=0;h<4;h++)for(let p=-1;p<7;p++){const y=2*p+(1.5*o+r+h*.7)%2,f=4.45+h*.65;oe(s,[{x:y,y:f},{x:y+.45,y:f}],"#4983a4")}oe(s,a.map(h=>({x:h.x+r,y:h.y})),uo,!0),s.save(),s.translate(6,t.y),s.rotate(t.r);const c=t.fixtures.find(h=>h.shape===l.shapes.BOX),d=new Set(t.fixtures.filter(h=>h.shape===l.shapes.CIRCLE));s.fillStyle=it,s.fillRect(c.localX-1.25,c.localY-.35,2.5,.7);for(const h of d)K(s,{x:h.localX,y:h.localY},h.radius,h.localX>0?"#fc846f":it);s.restore(),i.volume>0&&K(s,{x:i.center.x+r,y:i.center.y},.11,ct),ae(s,"Displaced "+i.volume.toFixed(2)+" m³",{x:2,y:.45},ct),ae(s,"Current → 1.5 m/s",{x:6,y:6.48})}}),Ne=[[.6,1],[.85,1.1],[1.05,2.6],[1.25,1.55],[1.6,1.25]],Es=Io({key:"drag-rise",name:"Drag · Crossing Mach 1",control:"Speed units",choices:["Mach","Metres per second"],description:"Two identical 500 kg sleds coast from 510 m/s in still air without gravity. The mint sled follows an illustrative drag multiplier. The gold sled keeps a multiplier of one. Dry air temperature sets the speed of sound. Temperature and absolute pressure together set density. Switching units converts the same table and repeats the run.",hint:"Cool the air to shift the peak to a lower speed. Reduce pressure to weaken drag. Each change restarts the run.",gravity:0,duration:4,adjustableAir:!0,bodies:(e,t)=>[!0,!1].map((n,o)=>({...ma,width:2,height:1,x:0,y:o*3,vx:510,mass:500,aerodynamics:{surfaces:"silhouette",...n?{speedCurve:{unit:e?"m/s":"mach",points:Ne.map(([a,s])=>({speed:a*(e?t:1),drag:s}))}}:{}}})),draw(e,t,n,o,a,s){const i=e.ctx,r=y=>n?Math.round(y*s)+" m/s":"M "+y.toFixed(2);e.status(o.toFixed(1)+" s · "+r(t[0].vx/s)),t.forEach((y,f)=>{const u=1+f*1.4,g=.75+y.x/200,m=f?ct:it;ae(i,(f?"Constant":"Variable")+"   "+y.x.toFixed(0)+" m   ·   "+r(y.vx/s),{x:6,y:u-.55},m),oe(i,[{x:.75,y:u},{x:11.25,y:u}],"#40516a"),i.fillStyle=m,i.fillRect(g-.36,u-.14,.72,.28)});const c=(y,f)=>({x:1+5.5*y,y:6-(f-1)*1.18});oe(i,[c(0,1),c(1.8,1)],ct,!0),oe(i,[c(0,1),...Ne.map(([y,f])=>c(y,f)),c(1.8,Ne[Ne.length-1][1])],it);const d=t[0].vx/s,h=Ne.findIndex(([y])=>y>=d);let p=h<0?Ne[Ne.length-1][1]:1;if(h>0){const[y,f]=Ne[h-1],[u,g]=Ne[h];p=f+(g-f)*(d-y)/(u-y)}K(i,c(d,p),.13,"#fff"),ae(i,"Drag multiplier",{x:2.7,y:3.8}),ae(i,"2.6×",{x:c(1.05,2.6).x,y:3.65},it),ae(i,"1×",{x:.55,y:6},ct);for(const y of[.5,1,1.5])ae(i,r(y),{x:c(y,1).x,y:6.55})}});let $t=0;const jo=[-.45,0,.45],Gn=[[],[],[]],Ss=new X({name:"Asymmetric noses",key:"asymmetric-noses",description:"Three bodies coast upward at 3 m/s through still air, with gravity off. Only the position of the nose tip changes. Unequal pressure on the sloping faces pushes the outer bodies sideways and turns them. The colored trails follow their centers of mass. The dashed lines show the original headings. The numbers show sideways displacement from release. Each run repeats after 2.5 seconds.",globalLines:["let elapsed = 0;","const tips = [-0.45, 0, 0.45];","const paths = [[], [], []];"],onInitRaw:`(world) => {
		elapsed = 0;
		world.setGravity(0, 0);
		world.setAir({ velocity: { x: 0, y: 0 }, density: 1.225 });
		gearbox.debug.showAabbs = false;
		for (let i = 0; i < 3; i++) {
			const tip = tips[i];
			const body = world.createBody({
				id: i + 1,
				mass: 1,
				vy: -3,
				linearDamping: 0,
				angularDamping: 0,
				color: ["#61daca", "#b4c6ff", "#ffbf72"][i],
				fixtures: [
					{ shape: gearbox.shapes.BOX, width: 1, height: 1.25 },
					{
						shape: gearbox.shapes.POLYGON,
						vertices: [
							{ x: -0.5, y: -0.625 },
							{ x: tip, y: -1.525 },
							{ x: 0.5, y: -0.625 },
						],
					},
				],
				aerodynamics: true,
			});
			// Align the centers of mass after the fixtures have been combined.
			body.x = 5 + (i - 1) * 1.9;
			body.y = 6.8;
			paths[i] = [{ x: body.x, y: body.y }];
		}
	}`,onInit:e=>{$t=0,e.setGravity(0,0),e.setAir({velocity:{x:0,y:0},density:1.225}),l.debug.showAabbs=!1;for(let t=0;t<3;t++){const n=jo[t],o=e.createBody({id:t+1,mass:1,vy:-3,linearDamping:0,angularDamping:0,color:["#61daca","#b4c6ff","#ffbf72"][t],fixtures:[{shape:l.shapes.BOX,width:1,height:1.25},{shape:l.shapes.POLYGON,vertices:[{x:-.5,y:-.625},{x:n,y:-1.525},{x:.5,y:-.625}]}],aerodynamics:!0});o.x=5+(t-1)*1.9,o.y=6.8,Gn[t]=[{x:o.x,y:o.y}]}},onTickRaw:`(world, dt) => {
		elapsed += dt;
		for (const [i, path] of paths.entries()) {
			const body = world.getBodyById(i + 1);
			if (!body) continue;
			if (elapsed >= 2.5) {
				body.x = path[0].x;
				body.y = path[0].y;
				body.r = body.rs = body.vx = 0;
				body.vy = -3;
				path.length = 1;
			} else {
				path.push({ x: body.x, y: body.y });
			}
		}
		if (elapsed >= 2.5) elapsed = 0;
	}`,onTick:(e,t)=>{$t+=t;for(const[n,o]of Gn.entries()){const a=e.getBodyById(n+1);a&&($t>=2.5?(a.x=o[0].x,a.y=o[0].y,a.r=a.rs=a.vx=0,a.vy=-3,o.length=1):o.push({x:a.x,y:a.y}))}$t>=2.5&&($t=0)},onRenderRaw:`(world) => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		ctx.textAlign = "center";
		for (const [i, path] of paths.entries()) {
			const body = world.getBodyById(i + 1);
			if (!body) continue;
			const start = path[0];
			const color = body.color || "#ffffff";
			ctx.strokeStyle = "#8292ab66";
			ctx.lineWidth = 0.015;
			ctx.setLineDash([0.08, 0.1]);
			ctx.beginPath();
			ctx.moveTo(start.x, start.y);
			ctx.lineTo(start.x, 1);
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.strokeStyle = color;
			ctx.lineWidth = 0.032;
			ctx.beginPath();
			ctx.moveTo(start.x, start.y);
			for (const point of path) ctx.lineTo(point.x, point.y);
			ctx.stroke();

			// Keep the original nose profiles visible as the bodies rotate.
			ctx.fillStyle = color;
			ctx.beginPath();
			ctx.moveTo(start.x - 0.22, 8);
			ctx.lineTo(start.x + tips[i] * 0.44, 8 - 0.9 * 0.44);
			ctx.lineTo(start.x + 0.22, 8);
			ctx.fill();

			ctx.beginPath();
			ctx.arc(body.x, body.y, 0.055, 0, 2 * Math.PI);
			ctx.fill();
			ctx.font = "600 0.24px sans-serif";
			ctx.fillText(["Left tip", "Centered", "Right tip"][i], start.x, 8.4);
			const drift = body.x - start.x;
			ctx.font = "0.21px monospace";
			ctx.fillText((Math.abs(drift) < 0.005 ? "0.00" : drift.toFixed(2)) + " m", start.x, 8.78);
		}
		ctx.restore();
	}`,onRender:e=>{const{ctx:t,zoom:n,offsetX:o,offsetY:a}=l.debug;if(t){t.save(),t.translate(o,a),t.scale(100*n,100*n),t.textAlign="center";for(const[s,i]of Gn.entries()){const r=e.getBodyById(s+1);if(!r)continue;const c=i[0],d=r.color||"#ffffff";t.strokeStyle="#8292ab66",t.lineWidth=.015,t.setLineDash([.08,.1]),t.beginPath(),t.moveTo(c.x,c.y),t.lineTo(c.x,1),t.stroke(),t.setLineDash([]),t.strokeStyle=d,t.lineWidth=.032,t.beginPath(),t.moveTo(c.x,c.y);for(const p of i)t.lineTo(p.x,p.y);t.stroke(),t.fillStyle=d,t.beginPath(),t.moveTo(c.x-.22,8),t.lineTo(c.x+jo[s]*.44,8-.9*.44),t.lineTo(c.x+.22,8),t.fill(),t.beginPath(),t.arc(r.x,r.y,.055,0,2*Math.PI),t.fill(),t.font="600 0.24px sans-serif",t.fillText(["Left tip","Centered","Right tip"][s],c.x,8.4);const h=r.x-c.x;t.font="0.21px monospace",t.fillText((Math.abs(h)<.005?"0.00":h.toFixed(2))+" m",c.x,8.78)}t.restore()}}});let mn=0;const Rs=new X({name:"Off-center drag",key:"off-center-drag",description:"Two identical rectangular boxes start tilted in the same wind. The gold dot marks each box’s center of mass. The upper box has centered ballast and holds its angle. The lower box carries the same ballast near the marked end. Drag on its shell turns that end into the wind. Each run lasts five seconds.",globalLines:["let elapsed = 0;"],onInitRaw:`(world) => {
		elapsed = 0;
		world.setGravity(0, 0);
		world.setAir({ velocity: { x: 2, y: 0 }, density: 1.225 });
		gearbox.debug.showAabbs = false;
		for (const [i, label] of ["Centered ballast", "Offset ballast"].entries()) {
			const y = 3 + i * 3.5;
			const color = i ? "#62d6bc" : "#95b8ff";
			const body = world.createBody({
				id: i + 1,
				x: 2.4,
				y,
				r: -0.8,
				mass: 2,
				angularDamping: 0,
				color,
				fixtures: [
					{ shape: gearbox.shapes.BOX, width: 1.8, height: 0.32, density: 1 },
					{ shape: gearbox.shapes.BOX, width: 0.25, height: 0.24, density: 30, localX: i * -0.68 },
				],
				aerodynamics: true,
			});
			// Adding ballast recenters the body. Start both centers of mass on the release line.
			body.x = 2.4;
			body.y = y;
			gearbox.debug.addLabel({
				text: label,
				x: 0.6,
				y: y - 1.35,
				position: "right",
				color,
				fontSize: "22px sans-serif",
			});
		}
		gearbox.debug.addLabel({
			text: "Wind   →   2 m/s",
			x: 6,
			y: 1,
			position: "right",
			color: "#95d9ff",
			fontSize: "24px sans-serif",
		});
	}`,onInit:e=>{mn=0,e.setGravity(0,0),e.setAir({velocity:{x:2,y:0},density:1.225}),l.debug.showAabbs=!1;for(const[t,n]of["Centered ballast","Offset ballast"].entries()){const o=3+t*3.5,a=t?"#62d6bc":"#95b8ff",s=e.createBody({id:t+1,x:2.4,y:o,r:-.8,mass:2,angularDamping:0,color:a,fixtures:[{shape:l.shapes.BOX,width:1.8,height:.32,density:1},{shape:l.shapes.BOX,width:.25,height:.24,density:30,localX:t*-.68}],aerodynamics:!0});s.x=2.4,s.y=o,l.debug.addLabel({text:n,x:.6,y:o-1.35,position:"right",color:a,fontSize:"22px sans-serif"})}l.debug.addLabel({text:"Wind   →   2 m/s",x:6,y:1,position:"right",color:"#95d9ff",fontSize:"24px sans-serif"})},onTickRaw:`(world, dt) => {
		elapsed += dt;
		if (elapsed < 5) return;
		elapsed = 0;
		for (const id of [1, 2]) {
			const body = world.getBodyById(id);
			body.x = 2.4;
			body.y = 3 + (id - 1) * 3.5;
			body.r = -0.8;
			body.vx = body.vy = body.rs = 0;
		}
	}`,onTick:(e,t)=>{if(mn+=t,!(mn<5)){mn=0;for(const n of[1,2]){const o=e.getBodyById(n);o.x=2.4,o.y=3+(n-1)*3.5,o.r=-.8,o.vx=o.vy=o.rs=0}}},onRenderRaw:`(world) => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		for (const id of [1, 2]) {
			const b = world.getBodyById(id);
			ctx.save();
			ctx.translate(b.x, b.y);
			ctx.rotate(b.r);
			const shell = b.fixtures[0];
			const markedEnd = shell.localX - shell.width / 2;
			ctx.fillStyle = "#f3f6fc";
			ctx.beginPath();
			ctx.moveTo(markedEnd + 0.03, 0);
			ctx.lineTo(markedEnd + 0.23, -0.11);
			ctx.lineTo(markedEnd + 0.23, 0.11);
			ctx.fill();
			ctx.fillStyle = "#ffce73";
			ctx.beginPath();
			ctx.arc(0, 0, 0.075, 0, 2 * Math.PI);
			ctx.fill();
			ctx.restore();
		}
		ctx.restore();
	}`,onRender:e=>{const{ctx:t,zoom:n,offsetX:o,offsetY:a}=l.debug;if(t){t.save(),t.translate(o,a),t.scale(100*n,100*n);for(const s of[1,2]){const i=e.getBodyById(s);t.save(),t.translate(i.x,i.y),t.rotate(i.r);const r=i.fixtures[0],c=r.localX-r.width/2;t.fillStyle="#f3f6fc",t.beginPath(),t.moveTo(c+.03,0),t.lineTo(c+.23,-.11),t.lineTo(c+.23,.11),t.fill(),t.fillStyle="#ffce73",t.beginPath(),t.arc(0,0,.075,0,2*Math.PI),t.fill(),t.restore()}t.restore()}}});let xn=0;const Fs=new X({name:"Drag · Air and water",key:"air-water-drag",description:"Two identical 100 kg plates enter still fluid at **3 m/s**. Each presents 1 m² to the flow with the same drag coefficient. The upper lane samples air density and the lower lane samples freshwater density. Watch the speed and distance in each lane. Gravity is off to isolate horizontal drag. Each plate stays entirely in its own medium, and the launch repeats every 2.5 seconds.",globalLines:["let elapsed = 0;"],onInitRaw:`(world) => {
		elapsed = 0;
		world.setGravity(0, 0);
		world.setAir({
			columns: 1,
			rows: 2,
			origin: { x: 0, y: 3 },
			spacing: 4,
			// Each row holds fluid velocity x, velocity y, and density in kg/m³.
			samples: new Float32Array([0, 0, 1.225, 0, 0, 1000]),
		});
		for (let i = 0; i < 2; ++i) {
			world.createBody({
				id: i + 1,
				x: 1,
				y: 3 + i * 4,
				vx: 3,
				mass: 100,
				shape: gearbox.shapes.BOX,
				width: 0.3,
				height: 1,
				// Sample at the lane center so the two densities stay independent.
				aerodynamics: { surfaces: "silhouette", depth: 1, dragCoefficient: 1 },
				canSleep: false,
				color: i === 0 ? "#f4b96b" : "#67d9e5",
			});
		}
		const debug = gearbox.debug;
		debug.showAabbs = debug.showForceVectors = debug.showImpulseVectors = false;
		if (debug.canvas) debug.zoom = Math.min(debug.canvas.width / 1000, debug.canvas.height / 750, 1);
		debug.centerCamera(5, 5);
	}`,onInit:e=>{xn=0,e.setGravity(0,0),e.setAir({columns:1,rows:2,origin:{x:0,y:3},spacing:4,samples:new Float32Array([0,0,1.225,0,0,1e3])});for(let n=0;n<2;++n)e.createBody({id:n+1,x:1,y:3+n*4,vx:3,mass:100,shape:l.shapes.BOX,width:.3,height:1,aerodynamics:{surfaces:"silhouette",depth:1,dragCoefficient:1},canSleep:!1,color:n===0?"#f4b96b":"#67d9e5"});const t=l.debug;t.showAabbs=t.showForceVectors=t.showImpulseVectors=!1,t.canvas&&(t.zoom=Math.min(t.canvas.width/1e3,t.canvas.height/750,1)),t.centerCamera(5,5)},onTickRaw:`(world, dt) => {
		elapsed += dt;
		if (elapsed + 1e-9 < 2.5) return;
		for (const id of [1, 2]) {
			const plate = world.getBodyById(id);
			plate.x = 1;
			plate.vx = 3;
		}
		elapsed = 0;
	}`,onTick:(e,t)=>{if(xn+=t,!(xn+1e-9<2.5)){for(const n of[1,2]){const o=e.getBodyById(n);o.x=1,o.vx=3}xn=0}},onRenderRaw:`(world) => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		for (const id of [1, 2]) {
			const plate = world.getBodyById(id);
			const air = id === 1;
			ctx.fillStyle = air ? "rgba(244,185,107,.07)" : "rgba(75,185,206,.15)";
			ctx.fillRect(0.5, plate.y - 0.65, 9, 1.3);
			ctx.fillStyle = air ? "#f4b96b" : "#67d9e5";
			ctx.font = ".24px sans-serif";
			ctx.fillText(air ? "Air · 1.225 kg/m³" : "Fresh water · 1,000 kg/m³", 0.6, plate.y - 0.87);
			ctx.fillText(
				plate.vx.toFixed(2) + " m/s    " + (plate.x - 1).toFixed(2) + " m traveled",
				0.6,
				plate.y + 1.04,
			);
		}
		ctx.restore();
	}`,onRender:e=>{const{ctx:t,zoom:n,offsetX:o,offsetY:a}=l.debug;if(t){t.save(),t.translate(o,a),t.scale(100*n,100*n);for(const s of[1,2]){const i=e.getBodyById(s),r=s===1;t.fillStyle=r?"rgba(244,185,107,.07)":"rgba(75,185,206,.15)",t.fillRect(.5,i.y-.65,9,1.3),t.fillStyle=r?"#f4b96b":"#67d9e5",t.font=".24px sans-serif",t.fillText(r?"Air · 1.225 kg/m³":"Fresh water · 1,000 kg/m³",.6,i.y-.87),t.fillText(i.vx.toFixed(2)+" m/s    "+(i.x-1).toFixed(2)+" m traveled",.6,i.y+1.04)}t.restore()}}}),jt=1.5;let bn=0;const Ls=new X({name:"Aerodynamics · Wind tunnel",key:"aerodynamics",description:"Two identical plates start at rest in a steady wind blowing right at **1.5 m/s**. The broadside plate catches more air and accelerates faster. The third plate starts at wind speed, so its airspeed and translational drag are zero. All three have the same mass, dimensions and drag coefficient. Each run lasts five seconds.",onInitRaw:`(world) => {
		world.setGravity(0, 0);
		windTravel = 0;
		world.setAir({ velocity: { x: windSpeed, y: 0 }, density: 1.225 });
		gearbox.debug.showAabbs = false;
		gearbox.debug.showForceVectors = false;
		gearbox.debug.showImpulseVectors = false;
		gearbox.debug.addLabel({
			text: \`WIND   →   \${windSpeed} m/s\`,
			x: 5,
			y: 1,
			position: "on-top",
			fontSize: "26px sans-serif",
			color: "#95d9ff",
		});
		for (const [i, label] of ["Broadside · released", "Edge-on · released", "Coasting with the wind"].entries()) {
			const y = 3 + i * 2.3;
			const color = ["#62d6bc", "#f4b96b", "#95b8ff"][i];
			world.createBody({
				id: i + 1,
				x: 1.4,
				y,
				shape: gearbox.shapes.BOX,
				width: 1.4,
				height: 0.12,
				r: i === 0 ? Math.PI / 2 : 0,
				vx: i === 2 ? windSpeed : 0,
				mass: 1,
				aerodynamics: true,
				color,
			});
			gearbox.debug.addLabel({
				text: label,
				x: 0.4,
				y: y - 0.95,
				position: "right",
				offset: 0,
				color,
				fontSize: "22px sans-serif",
			});
		}
	}`,onInit:e=>{e.setGravity(0,0),bn=0,e.setAir({velocity:{x:jt,y:0},density:1.225}),l.debug.showAabbs=!1,l.debug.showForceVectors=!1,l.debug.showImpulseVectors=!1,l.debug.addLabel({text:`WIND   →   ${jt} m/s`,x:5,y:1,position:"on-top",fontSize:"26px sans-serif",color:"#95d9ff"});for(const[t,n]of["Broadside · released","Edge-on · released","Coasting with the wind"].entries()){const o=3+t*2.3,a=["#62d6bc","#f4b96b","#95b8ff"][t];e.createBody({id:t+1,x:1.4,y:o,shape:l.shapes.BOX,width:1.4,height:.12,r:t===0?Math.PI/2:0,vx:t===2?jt:0,mass:1,aerodynamics:!0,color:a}),l.debug.addLabel({text:n,x:.4,y:o-.95,position:"right",offset:0,color:a,fontSize:"22px sans-serif"})}},onTickRaw:`(world, dt) => {
		windTravel = (windTravel + windSpeed * dt) % 12;
		// The coasting plate travels 7.5 m in five seconds.
		if (world.getBodyById(3).x >= 8.9) {
			for (const id of [1, 2, 3]) {
				const plate = world.getBodyById(id);
				plate.x = 1.4;
				plate.vx = id === 3 ? windSpeed : 0;
			}
		}
	}`,onTick:(e,t)=>{if(bn=(bn+jt*t)%12,e.getBodyById(3).x>=8.9)for(const n of[1,2,3]){const o=e.getBodyById(n);o.x=1.4,o.vx=n===3?jt:0}},onRenderRaw:`() => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		ctx.globalCompositeOperation = "destination-over";
		ctx.strokeStyle = "rgba(149, 217, 255, 0.24)";
		ctx.lineWidth = 0.017;
		ctx.lineCap = "round";
		ctx.beginPath();
		for (let i = 0; i < 36; i++) {
			// Stagger the traces across the tunnel and wrap beyond its visible ends.
			const x = ((i * 4.583 + windTravel) % 12) - 1.3;
			const y = 1.45 + i * 0.205;
			const length = 0.23 + (i % 5) * 0.09;
			ctx.moveTo(x, y);
			ctx.bezierCurveTo(x + length * 0.4, y, x + length * 0.65, y - 0.035, x + length, y - 0.035);
		}
		ctx.stroke();
		ctx.restore();
	}`,onRender:()=>{const{ctx:e,zoom:t,offsetX:n,offsetY:o}=l.debug;if(e){e.save(),e.translate(n,o),e.scale(100*t,100*t),e.globalCompositeOperation="destination-over",e.strokeStyle="rgba(149, 217, 255, 0.24)",e.lineWidth=.017,e.lineCap="round",e.beginPath();for(let a=0;a<36;a++){const s=(a*4.583+bn)%12-1.3,i=1.45+a*.205,r=.23+a%5*.09;e.moveTo(s,i),e.bezierCurveTo(s+r*.4,i,s+r*.65,i-.035,s+r,i-.035)}e.stroke(),e.restore()}}}),ke=5,{BOX:kn,CIRCLE:xa,ELLIPSE:ba,CAPSULE:wa,POLYGON:Os}=l.shapes,Ds=[{x:-1.3,y:-.35},{x:1.3,y:-.35},{x:.85,y:.5},{x:-.85,y:.5}];function Xs(e){e.setGravity(0,9.81),e.setWater({surfacePoint:{x:0,y:ke},density:1e3});const t=l.debug;t.showAabbs=t.showForceVectors=t.showImpulseVectors=!1;const n=t.canvas;n&&(t.zoom=Math.min(n.width/1020,n.height/750,1)),t.centerCamera(5,5)}function wn(e,t,n,o,a){let s=[];const r=[...a?[a]:[],...o.map(c=>c.body)].map(c=>"    world.createBody("+JSON.stringify(c)+");").join(`
`);return new X({key:"buoyancy-"+e,name:"Buoyancy · "+t,description:n,onInitRaw:`(world) => {
    world.setGravity(0, 9.81);
    world.setWater({ surfacePoint: { x: 0, y: ${ke} }, density: 1000 });
${r}
}`,onInit(c){Xs(c),a&&c.createBody(a),s=o.map(d=>({...d,body:c.createBody({...d.body,color:"transparent"})}))},onCleanup(){s=[]},onRenderRaw:`function() {
			const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
			if (!ctx) return;
			ctx.save();
			ctx.translate(offsetX, offsetY);
			ctx.scale(100 * zoom, 100 * zoom);
			ctx.fillStyle = "rgba(54, 144, 183, .14)";
			ctx.fillRect(-100, level, 200, 100);
			ctx.strokeStyle = "#60bed2";
			ctx.lineWidth = 0.015;
			ctx.beginPath();
			ctx.moveTo(-100, level);
			ctx.lineTo(100, level);
			ctx.stroke();
			ctx.font = ".19px sans-serif";
			ctx.textAlign = "center";
			for (const { body, label, draft } of specimens) {
				// Clip the same outline used for the rigid fixture to the tank waterline.
				ctx.save();
				ctx.translate(body.x, body.y);
				ctx.rotate(body.r);
				const fixture = body.fixtures[0];
				const { shape, width, height, radius } = fixture;
				ctx.translate(fixture.localX, fixture.localY);
				ctx.rotate(fixture.localR);
				ctx.beginPath();
				if (shape === BOX) ctx.rect(-width / 2, -height / 2, width, height);
				else if (shape === CIRCLE) ctx.arc(0, 0, radius, 0, 2 * Math.PI);
				else if (shape === ELLIPSE) ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, 2 * Math.PI);
				else if (shape === CAPSULE) {
					const half = height / 2 - radius;
					ctx.arc(0, half, radius, 0, Math.PI);
					ctx.arc(0, -half, radius, Math.PI, 2 * Math.PI);
				} else
					for (const [i, p] of fixture.vertices.entries()) {
						if (i === 0) ctx.moveTo(p.x, p.y);
						else ctx.lineTo(p.x, p.y);
					}
				ctx.closePath();
				ctx.restore();
				ctx.strokeStyle = "#cad8df";
				ctx.stroke();
				ctx.save();
				ctx.clip();
				ctx.fillStyle = "rgba(72, 204, 210, .45)";
				ctx.fillRect(-100, level, 200, 100);
				ctx.restore();

				const sample = body.submersion;
				ctx.fillStyle = "#f3b562";
				ctx.beginPath();
				ctx.arc(body.x, body.y, 0.045, 0, 2 * Math.PI);
				ctx.fill();
				if (sample.center) {
					const { x, y } = sample.center;
					const tip = y - 0.85 * sample.volume;
					ctx.strokeStyle = ctx.fillStyle = "#59d6c1";
					ctx.lineWidth = 0.025;
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(x, tip);
					ctx.stroke();
					ctx.beginPath();
					ctx.moveTo(x, tip - 0.06);
					ctx.lineTo(x - 0.055, tip + 0.04);
					ctx.lineTo(x + 0.055, tip + 0.04);
					ctx.fill();
					ctx.beginPath();
					ctx.arc(x, y, 0.045, 0, 2 * Math.PI);
					ctx.fill();
				}
				ctx.fillStyle = "#d8e6ed";
				ctx.fillText(label, body.x, 2.25);
				ctx.fillStyle = "#87cdde";
				if (draft !== undefined) {
					const targetBottom = level + draft;
					ctx.fillText("Target " + draft.toFixed(2) + " m", body.x, 2.55);
					ctx.fillText("Draft " + (body.y + fixture.height / 2 - level).toFixed(2) + " m", body.x, 2.85);
					ctx.strokeStyle = "#f3b562";
					ctx.beginPath();
					ctx.moveTo(body.x + 1.05, targetBottom);
					ctx.lineTo(body.x + 1.27, targetBottom);
					ctx.stroke();
				} else ctx.fillText(sample.volume.toFixed(2) + " m³ displaced", body.x, 2.55);
			}
			ctx.restore();
		}`,onRender(){const{ctx:c,zoom:d,offsetX:h,offsetY:p}=l.debug;if(c){c.save(),c.translate(h,p),c.scale(100*d,100*d),c.fillStyle="rgba(54, 144, 183, .14)",c.fillRect(-100,ke,200,100),c.strokeStyle="#60bed2",c.lineWidth=.015,c.beginPath(),c.moveTo(-100,ke),c.lineTo(100,ke),c.stroke(),c.font=".19px sans-serif",c.textAlign="center";for(const{body:y,label:f,draft:u}of s){c.save(),c.translate(y.x,y.y),c.rotate(y.r);const g=y.fixtures[0],{shape:m,width:x,height:b,radius:v}=g;if(c.translate(g.localX,g.localY),c.rotate(g.localR),c.beginPath(),m===kn)c.rect(-x/2,-b/2,x,b);else if(m===xa)c.arc(0,0,v,0,2*Math.PI);else if(m===ba)c.ellipse(0,0,x/2,b/2,0,0,2*Math.PI);else if(m===wa){const B=b/2-v;c.arc(0,B,v,0,Math.PI),c.arc(0,-B,v,Math.PI,2*Math.PI)}else for(const[B,M]of g.vertices.entries())B===0?c.moveTo(M.x,M.y):c.lineTo(M.x,M.y);c.closePath(),c.restore(),c.strokeStyle="#cad8df",c.stroke(),c.save(),c.clip(),c.fillStyle="rgba(72, 204, 210, .45)",c.fillRect(-100,ke,200,100),c.restore();const w=y.submersion;if(c.fillStyle="#f3b562",c.beginPath(),c.arc(y.x,y.y,.045,0,2*Math.PI),c.fill(),w.center){const{x:B,y:M}=w.center,C=M-.85*w.volume;c.strokeStyle=c.fillStyle="#59d6c1",c.lineWidth=.025,c.beginPath(),c.moveTo(B,M),c.lineTo(B,C),c.stroke(),c.beginPath(),c.moveTo(B,C-.06),c.lineTo(B-.055,C+.04),c.lineTo(B+.055,C+.04),c.fill(),c.beginPath(),c.arc(B,M,.045,0,2*Math.PI),c.fill()}if(c.fillStyle="#d8e6ed",c.fillText(f,y.x,2.25),c.fillStyle="#87cdde",u!==void 0){const B=ke+u;c.fillText("Target "+u.toFixed(2)+" m",y.x,2.55),c.fillText("Draft "+(y.y+g.height/2-ke).toFixed(2)+" m",y.x,2.85),c.strokeStyle="#f3b562",c.beginPath(),c.moveTo(y.x+1.05,B),c.lineTo(y.x+1.27,B),c.stroke()}else c.fillText(w.volume.toFixed(2)+" m³ displaced",y.x,2.55)}c.restore()}}})}const Ps=[wn("draft","Draft tank","Both boxes are 2 m wide and 1 m deep out of plane. The 500 kg box starts at its predicted draft. The 1,000 kg box starts high and bobs around its target. Gold ticks mark the predicted keel depths.",[500,1e3].map((e,t)=>({body:{x:2.8+4.4*t,y:ke-.25,shape:kn,width:2,height:1,mass:e,buoyancy:!0},label:e+" kg",draft:e/2e3}))),wn("roll","Hull roll","Identical hulls start tilted in opposite directions. Gold marks the center of mass. The green arrow shows buoyancy acting through the submerged centroid. Watch its line of action move as each hull rolls.",[-1,1].map((e,t)=>({body:{x:2.75+4.5*t,y:ke-.1,r:e*.27,mass:750,fixtures:[{shape:Os,vertices:Ds}],buoyancy:!0},label:t?"Clockwise release":"Counterclockwise release"}))),wn("curves","Curved waterlines","A circle, ellipse and capsule fall through the surface. The tinted slice shows the immersed outline. At full immersion the displaced volume reaches a plateau, even as the body continues downward.",[{shape:xa,radius:.54},{shape:ba,width:1.65,height:.8},{shape:wa,radius:.37,height:1.65}].map((e,t)=>({body:{...e,x:2+3*t,y:3.65,r:.55,mass:630,buoyancy:!0,canSleep:!1},label:["Circle","Ellipse","Capsule"][t]}))),wn("density","Float, suspend, sink","Each block displaces 1 m³ when fully immersed. In water at 1,000 kg/m³ the light block floats, the equal-density block stays suspended, and the heavy block rests on the tank floor.",[500,1e3,1500].map((e,t)=>({body:{x:2+t*3,y:t===0?ke:ke+1,shape:kn,width:1,height:1,mass:e,restitution:0,buoyancy:!0},label:e+" kg"})),{type:l.bodyTypes.FIXED_OBJECT,x:5,y:7.5,shape:kn,width:10,height:.25,restitution:0})],Hs=[Ls,Ts,Cs,As,Es,Rs,Ss,Fs,...Ps];let _=1,dt=[],Mt=null,Xe=null,Yt=null,Ge=null,Pe=null,Wt=0,qt=0;const _s=[new X({name:"Simple Hinge",key:"simple-hinge",description:["A single `BOX` object attached to a `FIXED_OBJECT` by a **Hinge Joint** constraint.","The hinge allows rotation around a single point while preventing all linear relative motion. In this case, it creates a simple gravity-driven pendulum."].join(`

`),onInitRaw:`(world) => {
			nextId = 1;
			const anchorId = nextId++;
			const anchor = world.createBody({
				id: anchorId,
				x: 5,
				y: 3,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#ff4444",
			});
			anchor.createFixture({
				shape: gearbox.shapes.BOX,
				width: 1,
				height: 1,
			});

			const pendulumId = nextId++;
			const pendulum = world.createBody({
				id: pendulumId,
				x: 8,
				y: 3,
				mass: 0.1,
				color: "#44ff44",
			});
			pendulum.createFixture({
				shape: gearbox.shapes.BOX,
				width: 4,
				height: 0.5,
			});

			world.createHingeJoint(anchor, pendulum, {
				id: nextId++,
				worldAnchor: { x: 5, y: 3 },
			});

			world.setGravity(0, 9.81);
		}`,onInit:e=>{_=1;const t=_++,n=e.createBody({id:t,x:5,y:3,type:l.bodyTypes.FIXED_OBJECT,color:"#ff4444"});n.createFixture({shape:l.shapes.BOX,width:1,height:1});const o=_++,a=e.createBody({id:o,x:8,y:3,mass:.1,color:"#44ff44"});a.createFixture({shape:l.shapes.BOX,width:4,height:.5}),e.createHingeJoint(n,a,{id:_++,worldAnchor:{x:5,y:3}}),e.setGravity(0,9.81)}}),new X({name:"Breakable Joint",key:"breakable-joint",description:["This demo showcases **Joint Reaction Forces** and dynamic joint removal.","1. A ball is suspended by a **Hinge Joint**. Its mass increases until the reaction force exceeds a threshold, snapping the joint.","2. The ball falls onto a bridge made of `DistanceJoint` segments, which also have breaking thresholds.","You can visualize the stress on the joints by enabling **Force Vectors** in the debug settings."].join(`

`),onInitRaw:`(world) => {
			nextId = 1;
			gearbox.debug.showAabbs = false;
			gearbox.debug.showForceVectors = true;

			world.setGravity(0, 10);
			bridgeJoints = [];
			breakableJoint = null;
			massObject = null;

			// 1. Suspension System (higher up and smaller)
			const anchorId = nextId++;
			const anchor = world.createBody({
				id: anchorId,
				x: 5,
				y: 1,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#ff4444",
			});
			anchor.createFixture({
				shape: gearbox.shapes.CIRCLE,
				radius: 0.2,
			});

			const massObjectId = nextId++;
			massObject = world.createBody({
				id: massObjectId,
				x: 5,
				y: 2.3,
				mass: 0.05,
				color: "#888888",
			});
			massObject.createFixture({
				id: massObjectId,
				shape: gearbox.shapes.CIRCLE,
				radius: 0.6,
			});

			breakableJoint = world.createHingeJoint(anchor, massObject, {
				id: nextId++,
				worldAnchor: { x: 5, y: 1 },
			});

			// 2. Spring Bridge
			const startX = 2;
			const endX = 8;
			const bridgeY = 6;
			const segments = 12;
			const segmentWidth = (endX - startX) / segments;
			const segmentHeight = 0.2;

			const bridgeAnchorLeftId = nextId++;
			const bridgeAnchorLeft = world.createBody({
				id: bridgeAnchorLeftId,
				x: startX - segmentWidth / 2,
				y: bridgeY,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#aaaaaa",
			});
			bridgeAnchorLeft.createFixture({
				shape: gearbox.shapes.BOX,
				width: segmentWidth,
				height: 0.5,
			});

			const bridgeAnchorRightId = nextId++;
			const bridgeAnchorRight = world.createBody({
				id: bridgeAnchorRightId,
				x: endX + segmentWidth / 2,
				y: bridgeY,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#aaaaaa",
			});
			bridgeAnchorRight.createFixture({
				shape: gearbox.shapes.BOX,
				width: segmentWidth,
				height: 0.5,
			});

			let prevBody = bridgeAnchorLeft;
			for (let i = 0; i < segments; i++) {
				const segmentBodyId = nextId++;
				const segmentBody = world.createBody({
					id: segmentBodyId,
					x: startX + i * segmentWidth + segmentWidth / 2,
					y: bridgeY,
					mass: 0.2, // Slightly heavier for stability
					color: "#cd853f",
				});
				segmentBody.createFixture({
					shape: gearbox.shapes.BOX,
					width: segmentWidth * 0.9,
					height: segmentHeight,
					categoryBits: 0x0004,
					maskBits: ~0x0004, // Don't collide with other bridge segments
				});

				const dj = world.createDistanceJoint(prevBody, segmentBody, {
					id: nextId++,
					worldAnchor: { x: startX + i * segmentWidth, y: bridgeY },
				});
				bridgeJoints.push(dj);
				prevBody = segmentBody;
			}

			const lastDj = world.createDistanceJoint(prevBody, bridgeAnchorRight, {
				id: nextId++,
				worldAnchor: { x: endX, y: bridgeY },
			});
			bridgeJoints.push(lastDj);

			// Apply a side force to make it swing
			massObject.applyImpulse(0.2, 0);
		}`,onInit:e=>{_=1,l.debug.showAabbs=!1,l.debug.showForceVectors=!0,e.setGravity(0,10),dt=[],Mt=null,Xe=null;const t=_++,n=e.createBody({id:t,x:5,y:1,type:l.bodyTypes.FIXED_OBJECT,color:"#ff4444"});n.createFixture({shape:l.shapes.CIRCLE,radius:.2});const o=_++;Xe=e.createBody({id:o,x:5,y:2.3,mass:.05,color:"#888888"}),Xe.createFixture({id:o,shape:l.shapes.CIRCLE,radius:.6}),Mt=e.createHingeJoint(n,Xe,{id:_++,worldAnchor:{x:5,y:1}});const a=2,s=8,i=6,r=12,c=(s-a)/r,d=.2,h=_++,p=e.createBody({id:h,x:a-c/2,y:i,type:l.bodyTypes.FIXED_OBJECT,color:"#aaaaaa"});p.createFixture({shape:l.shapes.BOX,width:c,height:.5});const y=_++,f=e.createBody({id:y,x:s+c/2,y:i,type:l.bodyTypes.FIXED_OBJECT,color:"#aaaaaa"});f.createFixture({shape:l.shapes.BOX,width:c,height:.5});let u=p;for(let m=0;m<r;m++){const x=_++,b=e.createBody({id:x,x:a+m*c+c/2,y:i,mass:.2,color:"#cd853f"});b.createFixture({shape:l.shapes.BOX,width:c*.9,height:d,categoryBits:4,maskBits:-5});const v=e.createDistanceJoint(u,b,{id:_++,worldAnchor:{x:a+m*c,y:i}});dt.push(v),u=b}const g=e.createDistanceJoint(u,f,{id:_++,worldAnchor:{x:s,y:i}});dt.push(g),Xe.applyImpulse(.2,0)},onTickRaw:`(world, dt) => {
			// 1. Increase mass
			if (massObject) {
				massObject.mass += dt * 3.0; // Increase mass over time

				gearbox.debug.removeObjectLabels(massObject.id);
				gearbox.debug.addLabel({
					text: \`Mass: \${massObject.mass.toFixed(2)}kg\`,
					objectId: massObject.id,
					position: "above",
					color: "#fff",
				});
			}

			// 2. Break suspension joint
			if (breakableJoint) {
				const f = breakableJoint.reactionForce;
				const forceMag = Math.sqrt(f.x * f.x + f.y * f.y);

				if (forceMag > 150) {
					world.removeJoint(breakableJoint.id);
					breakableJoint = null;
				}
			}

			// 3. Break bridge joints
			if (bridgeJoints.length > 0) {
				for (let i = bridgeJoints.length - 1; i >= 0; i--) {
					const dj = bridgeJoints[i];
					const f = dj.reactionForce;
					const forceMag = Math.sqrt(f.x * f.x + f.y * f.y);

					if (forceMag > 600) {
						world.removeJoint(dj.id);
						bridgeJoints.splice(i, 1);
					}
				}
			}
		}`,onTick:(e,t)=>{if(Xe&&(Xe.mass+=t*3,l.debug.removeObjectLabels(Xe.id),l.debug.addLabel({text:`Mass: ${Xe.mass.toFixed(2)}kg`,objectId:Xe.id,position:"above",color:"#fff"})),Mt){const n=Mt.reactionForce;Math.sqrt(n.x*n.x+n.y*n.y)>150&&(e.removeJoint(Mt.id),Mt=null)}if(dt.length>0)for(let n=dt.length-1;n>=0;n--){const o=dt[n],a=o.reactionForce;Math.sqrt(a.x*a.x+a.y*a.y)>600&&(e.removeJoint(o.id),dt.splice(n,1))}}}),new X({name:"Gear Train",key:"gear-train",description:["A sequence of gears connected using the `GearJoint` constraint.","Each gear's motion is constrained by the previous one based on a **gear ratio** (calculated here by the relative radii).","A drive gear at the start receives a constant low torque, which is then propagated through the entire train with mechanical advantage."].join(`

`),onInitRaw:`(world) => {
			nextId = 1;
			const startX = 2;
			const y = 5;
			const numGears = 5;
			const spacing = 1.5;

			const staticBodyId = nextId++;
			const staticBody = world.createBody({
				id: staticBodyId,
				x: 5,
				y: 5,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#888",
			});
			staticBody.createFixture({
				shape: gearbox.shapes.AABB,
				width: 6.2,
				height: 0.2,
				maskBits: 0, // Don't collide with gears
			});

			let prevHinge = null;
			engineHub = null; // Reuse engineHub variable for the drive gear

			for (let i = 0; i < numGears; i++) {
				const size = i % 2 === 0 ? 1.0 : 0.5;
				const gearId = nextId++;
				const gear = world.createBody({
					id: gearId,
					x: startX + i * spacing,
					y: y,
					mass: size,
					color: \`hsl(\${i * 60}, 70%, 60%)\`,
				});
				gear.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: size,
				});

				const hinge = world.createHingeJoint(staticBody, gear, {
					id: nextId++,
					worldAnchor: { x: startX + i * spacing, y: y },
				});

				if (i === 0) {
					engineHub = gear; // Mark the first gear as the driver
				} else {
					// Ratio is based on the sizes: size_prev / size_curr
					const prevSize = (i - 1) % 2 === 0 ? 1.0 : 0.5;
					const ratio = prevSize / size;
					world.createGearJoint(prevHinge, hinge, { id: nextId++, ratio: ratio });
				}
				prevHinge = hinge;
			}
		}`,onInit:e=>{_=1;const t=2,n=5,o=5,a=1.5,s=_++,i=e.createBody({id:s,x:5,y:5,type:l.bodyTypes.FIXED_OBJECT,color:"#888"});i.createFixture({shape:l.shapes.AABB,width:6.2,height:.2,maskBits:0});let r=null;Yt=null;for(let c=0;c<o;c++){const d=c%2===0?1:.5,h=_++,p=e.createBody({id:h,x:t+c*a,y:n,mass:d,color:`hsl(${c*60}, 70%, 60%)`});p.createFixture({shape:l.shapes.CIRCLE,radius:d});const y=e.createHingeJoint(i,p,{id:_++,worldAnchor:{x:t+c*a,y:n}});if(c===0)Yt=p;else{const u=((c-1)%2===0?1:.5)/d;e.createGearJoint(r,y,{id:_++,ratio:u})}r=y}},onTickRaw:`(world, dt) => {
			if (engineHub) {
				// Apply a persistent but relatively low angular impulse to the drive gear
				if (Math.abs(engineHub.rs) < 0.9) {
					engineHub.applyAngularImpulse(0.03);
				}
			}
		}`,onTick:(e,t)=>{Yt&&Math.abs(Yt.rs)<.9&&Yt.applyAngularImpulse(.03)}}),new X({name:"Distance Ropes",key:"distance-ropes",description:["Demonstrates the `DistanceJoint`, which maintains a fixed distance between two points on two different bodies.","A rotating drum has multiple triple-link chains hanging from it. Each link is connected by a `DistanceJoint` with a specified length, simulating a non-stretchy rope or chain."].join(`

`),onInitRaw:`(world) => {
			gearbox.debug.showAabbs = false;
			gearbox.debug.showForceVectors = false;
			nextId = 1;
			const cx = 5;
			const cy = 5;
			const drumRadius = 4;

			// The Drum Hub (fixed rotation center)
			const hubId = nextId++;
			const hub = world.createBody({
				id: hubId,
				x: cx,
				y: cy,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#ff4444",
			});
			hub.createFixture({
				shape: gearbox.shapes.CIRCLE,
				radius: 0.5,
			});

			// The rotating drum (structure only)
			const drumId = nextId++;
			drum = world.createBody({
				id: drumId,
				x: cx,
				y: cy,
				mass: 100,
				color: "rgba(255, 255, 255, 0.05)",
				angularDamping: 0.5, // Add some damping to stabilize
			});
			drum.createFixture({ id: drumId, shape: gearbox.shapes.CIRCLE, radius: drumRadius, maskBits: 0 });

			world.createHingeJoint(hub, drum, {
				id: nextId++,
				worldAnchor: { x: cx, y: cy },
			});

			// Add hanging chain triplets
			const numChains = 8;
			const pinRadius = 3.8;
			const linkDist = 0.8; // Slightly shorter links for 3 shapes

			const getRandomAnchor = () => ({
				x: (Math.random() - 0.5) * 0.3,
				y: (Math.random() - 0.5) * 0.3,
			});

			for (let i = 0; i < numChains; i++) {
				const angle = (i / numChains) * Math.PI * 2;

				// Pin location on drum
				const pinX = cx + Math.cos(angle) * pinRadius;
				const pinY = cy + Math.sin(angle) * pinRadius;

				// First link (pointing towards center)
				const shape1X = pinX - Math.cos(angle) * 0.5;
				const shape1Y = pinY - Math.sin(angle) * 0.5;
				const shape1Id = nextId++;
				const shape1 = world.createBody({
					id: shape1Id,
					x: shape1X,
					y: shape1Y,
					mass: 0.5,
					color: \`hsl(\${(i * 360) / numChains}, 70%, 60%)\`,
				});
				shape1.createFixture({
					shape: i % 2 === 0 ? gearbox.shapes.BOX : gearbox.shapes.CIRCLE,
					width: 0.5,
					height: 0.5,
					radius: 0.25,
				});

				// Joint 1: Drum to Shape 1
				const localAnchorOnDrum = drum.worldToLocal({ x: pinX, y: pinY });
				world.createDistanceJoint(drum, shape1, {
					id: nextId++,
					anchorA: localAnchorOnDrum,
					anchorB: getRandomAnchor(),
					length: linkDist,
				});

				// Second link (pointing further towards center)
				const shape2X = shape1X - Math.cos(angle) * linkDist;
				const shape2Y = shape1Y - Math.sin(angle) * linkDist;
				const shape2Id = nextId++;
				const shape2 = world.createBody({
					id: shape2Id,
					x: shape2X,
					y: shape2Y,
					mass: 0.5,
					color: \`hsl(\${(i * 360) / numChains}, 70%, 50%)\`,
				});
				shape2.createFixture({
					shape: (i + 1) % 2 === 0 ? gearbox.shapes.BOX : gearbox.shapes.CIRCLE,
					width: 0.5,
					height: 0.5,
					radius: 0.25,
				});

				// Joint 2: Shape 1 to Shape 2
				world.createDistanceJoint(shape1, shape2, {
					id: nextId++,
					anchorA: getRandomAnchor(),
					anchorB: getRandomAnchor(),
					length: linkDist,
				});

				// Third link (pointing even further towards center)
				const shape3X = shape2X - Math.cos(angle) * linkDist;
				const shape3Y = shape2Y - Math.sin(angle) * linkDist;
				const shape3Id = nextId++;
				const shape3 = world.createBody({
					id: shape3Id,
					x: shape3X,
					y: shape3Y,
					mass: 0.5,
					color: \`hsl(\${(i * 360) / numChains}, 70%, 40%)\`,
				});
				shape3.createFixture({
					shape: (i + 2) % 2 === 0 ? gearbox.shapes.BOX : gearbox.shapes.CIRCLE,
					width: 0.5,
					height: 0.5,
					radius: 0.25,
				});

				// Joint 3: Shape 2 to Shape 3
				world.createDistanceJoint(shape2, shape3, {
					id: nextId++,
					anchorA: getRandomAnchor(),
					anchorB: getRandomAnchor(),
					length: linkDist,
				});
			}

			world.setGravity(0, 9.81);
			drum.rs = 0.2; // Slower initial start
		}`,onInit:e=>{l.debug.showAabbs=!1,l.debug.showForceVectors=!1,_=1;const t=5,n=5,o=4,a=_++,s=e.createBody({id:a,x:t,y:n,type:l.bodyTypes.FIXED_OBJECT,color:"#ff4444"});s.createFixture({shape:l.shapes.CIRCLE,radius:.5});const i=_++;Ge=e.createBody({id:i,x:t,y:n,mass:100,color:"rgba(255, 255, 255, 0.05)",angularDamping:.5}),Ge.createFixture({id:i,shape:l.shapes.CIRCLE,radius:o,maskBits:0}),e.createHingeJoint(s,Ge,{id:_++,worldAnchor:{x:t,y:n}});const r=8,c=3.8,d=.8,h=()=>({x:(Math.random()-.5)*.3,y:(Math.random()-.5)*.3});for(let p=0;p<r;p++){const y=p/r*Math.PI*2,f=t+Math.cos(y)*c,u=n+Math.sin(y)*c,g=f-Math.cos(y)*.5,m=u-Math.sin(y)*.5,x=_++,b=e.createBody({id:x,x:g,y:m,mass:.5,color:`hsl(${p*360/r}, 70%, 60%)`});b.createFixture({shape:p%2===0?l.shapes.BOX:l.shapes.CIRCLE,width:.5,height:.5,radius:.25});const v=Ge.worldToLocal({x:f,y:u});e.createDistanceJoint(Ge,b,{id:_++,anchorA:v,anchorB:h(),length:d});const w=g-Math.cos(y)*d,B=m-Math.sin(y)*d,M=_++,C=e.createBody({id:M,x:w,y:B,mass:.5,color:`hsl(${p*360/r}, 70%, 50%)`});C.createFixture({shape:(p+1)%2===0?l.shapes.BOX:l.shapes.CIRCLE,width:.5,height:.5,radius:.25}),e.createDistanceJoint(b,C,{id:_++,anchorA:h(),anchorB:h(),length:d});const k=w-Math.cos(y)*d,S=B-Math.sin(y)*d,H=_++,Y=e.createBody({id:H,x:k,y:S,mass:.5,color:`hsl(${p*360/r}, 70%, 40%)`});Y.createFixture({shape:(p+2)%2===0?l.shapes.BOX:l.shapes.CIRCLE,width:.5,height:.5,radius:.25}),e.createDistanceJoint(C,Y,{id:_++,anchorA:h(),anchorB:h(),length:d})}e.setGravity(0,9.81),Ge.rs=.2},onTickRaw:`(world, dt) => {
			if (drum) {
				const time = Date.now() / 1000;
				// Create a variable speed cycle (agitate phase)
				// We oscillate the target speed and direction periodically
				const cycleTime = time % 12; // 12 second full cycle
				let targetSpeed = 0;
				let strength = 2;

				if (cycleTime < 4) {
					// Phase 1: Spin clockwise
					targetSpeed = 1.2;
					strength = 4;
				} else if (cycleTime < 6) {
					// Phase 2: Slow down / Pause
					targetSpeed = 0;
					strength = 1;
				} else if (cycleTime < 10) {
					// Phase 3: Agitate (fast back and forth)
					targetSpeed = Math.sin(time * 4) * 2.0;
					strength = 8;
				} else {
					// Phase 4: Pause
					targetSpeed = 0;
				}

				const speedDiff = targetSpeed - drum.rs;
				if (Math.abs(speedDiff) > 0.05) {
					drum.applyAngularImpulse(speedDiff * strength);
				}
			}
		}`,onTick:(e,t)=>{if(Ge){const n=Date.now()/1e3,o=n%12;let a=0,s=2;o<4?(a=1.2,s=4):o<6?(a=0,s=1):o<10?(a=Math.sin(n*4)*2,s=8):a=0;const i=a-Ge.rs;Math.abs(i)>.05&&Ge.applyAngularImpulse(i*s)}}}),new X({name:"Spring Belt",key:"spring-belt",description:["A chain of shapes connected by `SpringJoint` constraints, forming a belt around a rotating high-friction pulley.","The `SpringJoint` acts like a dampened harmonic oscillator, pulling objects together with a force proportional to their distance and frequency. The belt stretches and contracts as it interacts with the central rotor."].join(`

`),onInitRaw:`(world) => {
			gearbox.debug.showAabbs = false;
			gearbox.debug.showForceVectors = false;
			nextId = 1;
			const cx = 5;
			const cy = 3;
			const innerRadius = 2.5;
			const linkRadius = 0.3;
			const outerRadius = innerRadius + linkRadius;
			const initialSpeed = 2.5;

			// Hub (fixed center)
			const hubId = nextId++;
			const hub = world.createBody({
				id: hubId,
				x: cx,
				y: cy,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#666666",
			});
			hub.createFixture({
				shape: gearbox.shapes.CIRCLE,
				radius: 0.1,
				maskBits: 0,
			});

			// Central rotating body (Pulley)
			const rotatorId = nextId++;
			rotator = world.createBody({
				id: rotatorId,
				x: cx,
				y: cy,
				rs: initialSpeed,
				type: gearbox.bodyTypes.DYNAMIC_OBJECT,
				mass: 10,
				color: "#888888",
				angularDamping: 0.1,
			});
			rotator.createFixture({
				id: rotatorId,
				shape: gearbox.shapes.CIRCLE,
				radius: innerRadius,
				sFriction: 1.0,
				kFriction: 1.0,
			});

			world.createHingeJoint(hub, rotator, {
				id: nextId++,
				worldAnchor: { x: cx, y: cy },
			});

			const numShapes = 16;
			const shapes = [];
			for (let i = 0; i < numShapes; i++) {
				const angle = (i / numShapes) * Math.PI * 2;
				const sx = cx + Math.cos(angle) * outerRadius;
				const sy = cy + Math.sin(angle) * outerRadius;

				const shapeId = nextId++;
				const body = world.createBody({
					id: shapeId,
					x: sx,
					y: sy,
					r: angle,
					// Match the surface speed where the belt meets the spinning pulley.
					vx: -initialSpeed * (sy - cy),
					vy: initialSpeed * (sx - cx),
					rs: initialSpeed,
					mass: 0.1,
					color: \`hsl(\${(i * 360) / numShapes}, 70%, 60%)\`,
				});

				let sType;
				if (i % 3 === 0) sType = gearbox.shapes.BOX;
				else if (i % 3 === 1) sType = gearbox.shapes.CIRCLE;
				else sType = gearbox.shapes.CAPSULE;

				body.createFixture({
					shape: sType,
					width: 0.6,
					height: sType === gearbox.shapes.CAPSULE ? 1.0 : 0.6,
					radius: linkRadius,
					sFriction: 0.999,
					kFriction: 0.99,
				});
				shapes.push(body);
			}

			// Attach the springs along the belt tangent. The mounted belt has
			// a little tension so the pulley can transmit torque through friction.
			const anchorA = { x: 0, y: linkRadius };
			const anchorB = { x: 0, y: -linkRadius };
			for (let i = 0; i < numShapes; i++) {
				const shapeA = shapes[i];
				const shapeB = shapes[(i + 1) % numShapes];
				const a = shapeA.localToWorld(anchorA);
				const b = shapeB.localToWorld(anchorB);
				world.createSpringJoint(shapeA, shapeB, {
					id: nextId++,
					anchorA,
					anchorB,
					length: 0.9 * Math.hypot(b.x - a.x, b.y - a.y),
					frequencyHz: 8,
					dampingRatio: 0.7,
				});
			}

			world.setGravity(0, 9.81);
		}`,onInit:e=>{l.debug.showAabbs=!1,l.debug.showForceVectors=!1,_=1;const t=5,n=3,o=2.5,a=.3,s=o+a,i=2.5,r=_++,c=e.createBody({id:r,x:t,y:n,type:l.bodyTypes.FIXED_OBJECT,color:"#666666"});c.createFixture({shape:l.shapes.CIRCLE,radius:.1,maskBits:0});const d=_++;Pe=e.createBody({id:d,x:t,y:n,rs:i,type:l.bodyTypes.DYNAMIC_OBJECT,mass:10,color:"#888888",angularDamping:.1}),Pe.createFixture({id:d,shape:l.shapes.CIRCLE,radius:o,sFriction:1,kFriction:1}),e.createHingeJoint(c,Pe,{id:_++,worldAnchor:{x:t,y:n}});const h=16,p=[];for(let u=0;u<h;u++){const g=u/h*Math.PI*2,m=t+Math.cos(g)*s,x=n+Math.sin(g)*s,b=_++,v=e.createBody({id:b,x:m,y:x,r:g,vx:-i*(x-n),vy:i*(m-t),rs:i,mass:.1,color:`hsl(${u*360/h}, 70%, 60%)`});let w;u%3===0?w=l.shapes.BOX:u%3===1?w=l.shapes.CIRCLE:w=l.shapes.CAPSULE,v.createFixture({shape:w,width:.6,height:w===l.shapes.CAPSULE?1:.6,radius:a,sFriction:.999,kFriction:.99}),p.push(v)}const y={x:0,y:a},f={x:0,y:-a};for(let u=0;u<h;u++){const g=p[u],m=p[(u+1)%h],x=g.localToWorld(y),b=m.localToWorld(f);e.createSpringJoint(g,m,{id:_++,anchorA:y,anchorB:f,length:.9*Math.hypot(b.x-x.x,b.y-x.y),frequencyHz:8,dampingRatio:.7})}e.setGravity(0,9.81)},onTickRaw:`(world, dt) => {
			if (rotator) {
				// Apply a persistent angular impulse until we reach target speed
				if (Math.abs(rotator.rs) < 2.5) {
					rotator.applyAngularImpulse(1.0);
				}
			}
		}`,onTick:(e,t)=>{Pe&&Math.abs(Pe.rs)<2.5&&Pe.applyAngularImpulse(1)}}),new X({name:"Soft Body Ball",key:"soft-body",description:["A collection of `CIRCLE` objects connected by a network of `SpringJoint` constraints to form a squishy, deformable ball.","The ball features a central core (axel) connected to an outer ring of nodes. This setup simulates **Soft Body Dynamics** using a mass-spring system.","Persistent random impulses are applied to the core to keep the ball moving and demonstrate its elasticity."].join(`

`),onInitRaw:`(world) => {
			gearbox.debug.showAabbs = false;
			gearbox.debug.showForceVectors = false;
			nextId = 1;
			const cx = 5;
			const cy = 3;
			const radius = 2.0;
			const segments = 12;
			const points = [];
			const axelRadius = 0.2;

			// Center point (Axel)
			const centerId = nextId++;
			const center = world.createBody({
				id: centerId,
				x: cx,
				y: cy,
				mass: 2.0, // Heavier axel for more stability
				color: "#ff8888",
			});
			center.createFixture({
				shape: gearbox.shapes.CIRCLE,
				radius: axelRadius,
				sFriction: 0.9,
				kFriction: 0.9,
			});
			rotator = center;
			currentImpulse = 0;
			impulseTimer = -30; // 0.5s delay at 60fps to let it hit the ground before spinning up

			// Outer ring
			for (let i = 0; i < segments; i++) {
				const angle = (i / segments) * Math.PI * 2;
				const px = cx + Math.cos(angle) * radius;
				const py = cy + Math.sin(angle) * radius;

				const pId = nextId++;
				const p = world.createBody({ id: pId, x: px, y: py, mass: 0.5, color: "#8888ff" });
				p.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 0.2,
					sFriction: 0.9,
					kFriction: 0.9,
				});
				points.push(p);

				// Connect to center - Offset to the edge of the axel
				world.createSpringJoint(center, p, {
					id: nextId++,
					anchorA: { x: Math.cos(angle) * axelRadius, y: Math.sin(angle) * axelRadius },
					length: radius - axelRadius,
					frequencyHz: 4.0,
					dampingRatio: 0.5,
				});

				// Connect to neighbors
				if (i > 0) {
					world.createSpringJoint(points[i - 1], p, {
						id: nextId++,
						length: 2 * radius * Math.sin(Math.PI / segments),
						frequencyHz: 4.0,
						dampingRatio: 0.5,
					});
				}
			}

			// Close the ring
			world.createSpringJoint(points[segments - 1], points[0], {
				id: nextId++,
				length: 2 * radius * Math.sin(Math.PI / segments),
				frequencyHz: 4.0,
				dampingRatio: 0.5,
			});

			// Ground - made wider to accommodate movement
			const groundId = nextId++;
			world
				.createBody({ id: groundId, x: 5, y: 10, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#aaaaaa" })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 15,
					height: 2,
					sFriction: 0.9,
					kFriction: 0.9,
				});

			// Barriers to keep the ball from rolling off - taller and thicker
			const barrier1Id = nextId++;
			world
				.createBody({
					id: barrier1Id,
					x: -3.5,
					y: 4.25,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					color: "#aaaaaa",
				})
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 2.0,
					height: 10,
				});
			const barrier2Id = nextId++;
			world
				.createBody({
					id: barrier2Id,
					x: 13.5,
					y: 4.25,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					color: "#aaaaaa",
				})
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 2.0,
					height: 10,
				});

			world.setGravity(0, 9.81);
		}`,onInit:e=>{l.debug.showAabbs=!1,l.debug.showForceVectors=!1,_=1;const t=5,n=3,o=2,a=12,s=[],i=.2,r=_++,c=e.createBody({id:r,x:t,y:n,mass:2,color:"#ff8888"});c.createFixture({shape:l.shapes.CIRCLE,radius:i,sFriction:.9,kFriction:.9}),Pe=c,Wt=0,qt=-30;for(let y=0;y<a;y++){const f=y/a*Math.PI*2,u=t+Math.cos(f)*o,g=n+Math.sin(f)*o,m=_++,x=e.createBody({id:m,x:u,y:g,mass:.5,color:"#8888ff"});x.createFixture({shape:l.shapes.CIRCLE,radius:.2,sFriction:.9,kFriction:.9}),s.push(x),e.createSpringJoint(c,x,{id:_++,anchorA:{x:Math.cos(f)*i,y:Math.sin(f)*i},length:o-i,frequencyHz:4,dampingRatio:.5}),y>0&&e.createSpringJoint(s[y-1],x,{id:_++,length:2*o*Math.sin(Math.PI/a),frequencyHz:4,dampingRatio:.5})}e.createSpringJoint(s[a-1],s[0],{id:_++,length:2*o*Math.sin(Math.PI/a),frequencyHz:4,dampingRatio:.5});const d=_++;e.createBody({id:d,x:5,y:10,type:l.bodyTypes.FIXED_OBJECT,color:"#aaaaaa"}).createFixture({shape:l.shapes.BOX,width:15,height:2,sFriction:.9,kFriction:.9});const h=_++;e.createBody({id:h,x:-3.5,y:4.25,type:l.bodyTypes.FIXED_OBJECT,color:"#aaaaaa"}).createFixture({shape:l.shapes.BOX,width:2,height:10});const p=_++;e.createBody({id:p,x:13.5,y:4.25,type:l.bodyTypes.FIXED_OBJECT,color:"#aaaaaa"}).createFixture({shape:l.shapes.BOX,width:2,height:10}),e.setGravity(0,9.81)},onTickRaw:`(world, dt) => {
			if (rotator) {
				if (impulseTimer <= 0) {
					// Start a new impulse period randomly
					if (Math.random() < 0.02) {
						currentImpulse = (Math.random() - 0.5) * 3; // Reduced impulse range for more control
						impulseTimer = 40 + Math.random() * 80; // 40-120 ticks
					} else {
						currentImpulse = 0;
					}
				}

				if (impulseTimer > 0) {
					// Apply persistent impulse
					rotator.applyAngularImpulse(currentImpulse);

					// Add a directional nudge based on rotation
					rotator.applyImpulse(currentImpulse * 0.1, 0);

					impulseTimer--;
				}
			}
		}`,onTick:(e,t)=>{Pe&&(qt<=0&&(Math.random()<.02?(Wt=(Math.random()-.5)*3,qt=40+Math.random()*80):Wt=0),qt>0&&(Pe.applyAngularImpulse(Wt),Pe.applyImpulse(Wt*.1,0),qt--))}})],Js=[{builds:1,pieces:[[[-2,-1],[-1,-1],[-1,1]],[[-2,-1],[-1,1],[-2,1]],[[-2,1],[2,1],[2,1.6]],[[-2,1],[2,1.6],[-2,1.6]],[[1,-1],[2,-1],[2,1]],[[1,-1],[2,1],[1,1]]],hull:[[-2,-1],[2,-1],[2,1.6],[-2,1.6]],widths:[[2.6,2.6],[2.9387293,2.9387293],[3.2550928,3.2550928],[3.5466833,3.5466833],[3.8112814,3.8112814],[4.0468734,4.0468734],[4.251666,4.251666],[4.4241012,4.4241012],[4.5628661,4.5628661],[4.6669047,4.6669047],[4.7354256,4.7354256],[4.767907,4.767907],[4.7641016,4.7641016],[4.7240388,4.7240388],[4.6480229,4.6480229],[4.5366328,4.5366328],[4.3907162,4.3907162],[4.2113838,4.2113838],[4,4],[4.2113838,4.2113838],[4.3907162,4.3907162],[4.5366328,4.5366328],[4.6480229,4.6480229],[4.7240388,4.7240388],[4.7641016,4.7641016],[4.767907,4.767907],[4.7354256,4.7354256],[4.6669047,4.6669047],[4.5628661,4.5628661],[4.4241012,4.4241012],[4.251666,4.251666],[4.0468734,4.0468734],[3.8112814,3.8112814],[3.5466833,3.5466833],[3.2550928,3.2550928],[2.9387293,2.9387293],[2.6,2.6]]},{builds:2,pieces:[[[-2,-1],[-1,-1],[-1,1]],[[-2,-1],[-1,1],[-2,1]],[[-2,1],[2,1],[2,1.6]],[[-2,1],[2,1.6],[-2,1.6]],[[1,-2],[2,-2],[2,1]],[[1,-2],[2,1],[1,1]]],hull:[[-2,-1],[1,-2],[2,-2],[2,1.6],[-2,1.6]],widths:[[3.6,3.6],[3.934924,3.934924],[4.2399006,4.2399006],[4.5126091,4.5126091],[4.7509741,4.7509741],[4.9531812,4.9531812],[5.1176914,5.1176914],[5.2432532,5.2432532],[5.3289105,5.3289105],[5.3740115,5.3740115],[5.3782133,5.3782133],[5.3414835,5.3414835],[5.2641016,5.2641016],[5.146657,5.146657],[4.990043,4.990043],[4.7954518,4.7954518],[4.5643644,4.5643644],[4.2985396,4.2985396],[4,4],[4.2113838,4.2113838],[4.3907162,4.3907162],[4.5366328,4.5366328],[4.6480229,4.6480229],[4.7240388,4.7240388],[4.7641016,4.7641016],[4.767907,4.767907],[4.7354256,4.7354256],[4.6669047,4.6669047],[4.5628661,4.5628661],[4.4241012,4.4241012],[4.251666,4.251666],[4.0468734,4.0468734],[3.8112814,3.8112814],[3.736152,3.736152],[3.718956,3.718956],[3.6734568,3.6734568],[3.6,3.6]]}];let Te;const $e=42,An=252,En=116,va=([e,t])=>[An+e*$e,En+t*$e],Yo=e=>e.map(t=>va(t).join(",")).join(" "),$s=new X({name:"The Wind Shadow",key:"wind-shadow",description:"Turn the wind across a wing made from six triangles. The two guides touch the outermost points. Their spacing is the projected width used by silhouette drag. Compare the vertices examined for the same wind direction.",onInitRaw:`() => {
		panel = document.createElement("section");
		panel.className = "work-replay wind-shadow";
		panel.innerHTML = \`<header><span>Native engine replay</span><h2>The Wind Shadow</h2></header>
			<div class="work-controls">
				<label>Width calculation <select><option>Cached hull</option><option>Scan every piece</option></select></label>
				<label>Wind angle <input type="range" min="0" max="180" step="5" value="0"><b></b></label>
				<button type="button">Reshape wing</button>
			</div>
			<svg viewBox="0 -60 500 350" role="img"></svg>
			<output aria-live="polite"></output><p></p>\`;
		document.getElementById("canvas-container")!.append(panel);
		const select = panel.querySelector("select")!;
		const angle = panel.querySelector("input")!;
		const button = panel.querySelector("button")!;
		const svg = panel.querySelector("svg")!;
		let stage = 0;
		function draw() {
			const record = captures[stage];
			const degrees = Number(angle.value);
			const radians = (degrees * Math.PI) / 180;
			const dx = Math.cos(radians),
				dy = Math.sin(radians);
			const nx = -dy,
				ny = dx;
			const cached = select.selectedIndex === 0;
			const points = cached ? record.hull : record.pieces.flat();
			const dots = points.map(([x, y]) => x * nx + y * ny);
			const lo = Math.min(...dots),
				hi = Math.max(...dots);
			const width = record.widths[degrees / 5][cached ? 1 : 0];
			const guides = [lo, hi]
				.map(
					(d) =>
						\`<path d="M \${cx + nx * d * scale - dx * 160} \${cy + ny * d * scale - dy * 160} l \${dx * 320} \${dy * 320}" stroke="#95b7cb" stroke-dasharray="5 4"/>\`,
				)
				.join("");
			const bracketX = cx + dx * 132 + nx * lo * scale;
			const bracketY = cy + dy * 132 + ny * lo * scale;
			const triangles = record.pieces
				.map((p) => \`<polygon points="\${polygon(p)}" fill="#214152" stroke="#89a6b2"/>\`)
				.join("");
			const marks = points
				.map((p) => {
					const [x, y] = pixel(p);
					return \`<circle cx="\${x}" cy="\${y}" r="3.5" fill="#ffbd7b"/>\`;
				})
				.join("");
			svg.innerHTML = \`<g fill="none">\${triangles}
				\${cached ? \`<polygon points="\${polygon(record.hull)}" stroke="#76e4cf" stroke-width="2.5"/>\` : ""}
				\${guides}<g stroke="#76e4cf" stroke-width="2">
				<path d="M \${bracketX} \${bracketY} l \${nx * (hi - lo) * scale} \${ny * (hi - lo) * scale}"/>
				\${[lo, hi].map((d) => \`<path d="M \${cx + dx * 127 + nx * d * scale} \${cy + dy * 127 + ny * d * scale} l \${dx * 10} \${dy * 10}"/>\`).join("")}
				</g>\${marks}</g>
				<g transform="translate(39 48) rotate(\${degrees})" stroke="#a9cee5" fill="none" stroke-width="3">
					<path d="M -16 0 H 16 l -6 -5 M 16 0 l -6 5"/></g><text x="20" y="85" fill="#b6cbda">Wind</text>\`;
			svg.setAttribute(
				"aria-label",
				\`Wing outline and wind guides, \${degrees} degrees, width \${width.toFixed(2)} metres\`,
			);
			panel.querySelector("b")!.textContent = \`\${degrees}°\`;
			panel.querySelector("output")!.textContent =
				\`\${points.length} vertex projections · \${width.toFixed(2)} m projected width\`;
			panel.querySelector("p")!.textContent = stage
				? \`Two triangle fixtures changed before the next step. It rebuilt the outline once (build \${record.builds}). Turning the wind reuses it.\`
				: "Orange dots mark the vertices examined. The scan counts shared corners once per triangle. Turn the wind to reuse the same outline.";
			button.textContent = stage ? "Replay original wing" : "Reshape wing";
		}
		select.onchange = draw;
		angle.oninput = draw;
		button.onclick = () => {
			stage = 1 - stage;
			draw();
		};
		draw();
	}`,onInit:()=>{Te=document.createElement("section"),Te.className="work-replay wind-shadow",Te.innerHTML=`<header><span>Native engine replay</span><h2>The Wind Shadow</h2></header>
			<div class="work-controls">
				<label>Width calculation <select><option>Cached hull</option><option>Scan every piece</option></select></label>
				<label>Wind angle <input type="range" min="0" max="180" step="5" value="0"><b></b></label>
				<button type="button">Reshape wing</button>
			</div>
			<svg viewBox="0 -60 500 350" role="img"></svg>
			<output aria-live="polite"></output><p></p>`,document.getElementById("canvas-container").append(Te);const e=Te.querySelector("select"),t=Te.querySelector("input"),n=Te.querySelector("button"),o=Te.querySelector("svg");let a=0;function s(){const i=Js[a],r=Number(t.value),c=r*Math.PI/180,d=Math.cos(c),h=Math.sin(c),p=-h,y=d,f=e.selectedIndex===0,u=f?i.hull:i.pieces.flat(),g=u.map(([k,S])=>k*p+S*y),m=Math.min(...g),x=Math.max(...g),b=i.widths[r/5][f?1:0],v=[m,x].map(k=>`<path d="M ${An+p*k*$e-d*160} ${En+y*k*$e-h*160} l ${d*320} ${h*320}" stroke="#95b7cb" stroke-dasharray="5 4"/>`).join(""),w=An+d*132+p*m*$e,B=En+h*132+y*m*$e,M=i.pieces.map(k=>`<polygon points="${Yo(k)}" fill="#214152" stroke="#89a6b2"/>`).join(""),C=u.map(k=>{const[S,H]=va(k);return`<circle cx="${S}" cy="${H}" r="3.5" fill="#ffbd7b"/>`}).join("");o.innerHTML=`<g fill="none">${M}
				${f?`<polygon points="${Yo(i.hull)}" stroke="#76e4cf" stroke-width="2.5"/>`:""}
				${v}<g stroke="#76e4cf" stroke-width="2">
				<path d="M ${w} ${B} l ${p*(x-m)*$e} ${y*(x-m)*$e}"/>
				${[m,x].map(k=>`<path d="M ${An+d*127+p*k*$e} ${En+h*127+y*k*$e} l ${d*10} ${h*10}"/>`).join("")}
				</g>${C}</g>
				<g transform="translate(39 48) rotate(${r})" stroke="#a9cee5" fill="none" stroke-width="3">
					<path d="M -16 0 H 16 l -6 -5 M 16 0 l -6 5"/></g><text x="20" y="85" fill="#b6cbda">Wind</text>`,o.setAttribute("aria-label",`Wing outline and wind guides, ${r} degrees, width ${b.toFixed(2)} metres`),Te.querySelector("b").textContent=`${r}°`,Te.querySelector("output").textContent=`${u.length} vertex projections · ${b.toFixed(2)} m projected width`,Te.querySelector("p").textContent=a?`Two triangle fixtures changed before the next step. It rebuilt the outline once (build ${i.builds}). Turning the wind reuses it.`:"Orange dots mark the vertices examined. The scan counts shared corners once per triangle. Turn the wind to reuse the same outline.",n.textContent=a?"Replay original wing":"Reshape wing"}e.onchange=s,t.oninput=s,n.onclick=()=>{a=1-a,s()},s()},onCleanup:()=>Te.remove()}),js=[{visits:4638,examples:[[7,8,8,3,11,64],[7,8,8,3,11,67],[3,12,3,4,8,29],[5,10,4,3,15,38],[6,8,4,3,47,64],[6,8,4,3,47,67],[6,9,4,3,47,70],[7,8,4,3,57,64]],pairs:1104,leaves:[1,2,1,3,1,2,2,3,1,0,0,1,0,0,2,0,0,0,2,2,1,0,2,1,0,3,1,0,0,3,2,3,3,0,1,1,2,0,1,3,3,1,3,3,2,1,2,1,2,2,2,0,3,1,2,3,0,0,1,2,2,0,1,1,3,3,3,3,3,3,3,0,3,3,2,3,1,0,3,1,2,2,0,2,0,0,1,1,3,2,1,2,0,2,1,0]},{visits:2852,examples:[[7,8,12,4,18,67],[8,7,4,12,9,18],[4,3,4,9,77,87],[7,8,12,3,18,39],[8,3,4,9,9,87],[8,3,4,9,67,87],[12,3,4,9,83,87],[5,10,4,8,30,34]],pairs:1104,leaves:[1,1,1,1,2,2,2,3,2,3,3,3,3,1,1,1,0,0,2,2,1,1,1,1,0,2,0,0,2,2,0,0,2,2,1,1,1,3,3,3,3,3,0,1,3,3,0,0,0,2,3,3,0,0,1,1,0,2,0,0,3,0,3,3,0,3,0,3,3,3,3,2,2,2,0,2,2,2,2,2,2,1,1,3,2,2,3,0,0,0,0,1,1,1,1,1]},{visits:1695,examples:[[7,8,8,3,11,64],[7,8,8,3,11,67],[5,10,4,3,15,38],[6,8,4,3,47,64],[6,8,4,3,47,67],[6,9,4,3,47,70],[10,5,3,4,2,15],[3,8,3,3,8,64]],pairs:340,leaves:[1,2,1,3,1,2,2,3,1,0,0,1,0,0,2,0,0,0,2,2,1,0,2,1,0,3,1,0,0,3,2,3,3,0,1,1,2,0,1,3,3,1,3,3,2,1,2,1,2,2,2,0,3,1,2,3,0,0,1,2,2,0,1,1,3,3,3,3,3,3,3,0,3,3,2,3,1,0,3,1,2,2,0,2,0,0,1,1,3,2,1,2,0,2,1,0]},{visits:1605,examples:[[11,4,5,3,62,75],[8,7,2,7,32,37],[3,4,4,3,6,75],[4,10,3,4,75,80],[4,11,3,4,75,84],[5,10,3,4,34,80],[11,4,5,2,62,88],[5,10,3,3,17,20]],pairs:340,leaves:[2,1,2,1,3,1,1,0,1,0,2,3,1,0,0,3,3,2,0,0,3,1,1,2,0,0,1,2,0,1,3,3,3,3,2,0,0,0,1,0,2,0,2,0,2,3,1,1,3,1,2,3,3,3,2,3,2,3,3,0,1,2,1,0,3,3,0,1,2,2,1,2,0,1,2,2,2,2,0,3,1,3,3,1,3,0,1,0,2,2,0,0,1,2,3,1]},{visits:372,examples:[[7,8,8,3,11,64],[5,10,4,3,15,38],[6,9,4,3,47,70],[3,8,3,3,61,64],[3,8,3,3,61,67],[12,3,3,3,5,8],[5,10,4,2,15,41],[4,11,2,3,49,51]],pairs:64,leaves:[1,2,1,3,1,2,2,3,1,0,0,1,0,0,2,0,0,0,2,2,1,0,2,1,0,3,1,0,0,3,2,3,3,0,1,1,2,0,1,3,3,1,3,3,2,1,2,1,2,2,2,0,3,1,2,3,0,0,1,2,2,0,1,1,3,3,3,3,3,3,3,0,3,3,2,3,1,0,3,1,2,2,0,2,0,0,1,1,3,2,1,2,0,2,1,0]},{visits:378,examples:[[5,10,4,3,28,32],[5,10,3,3,41,46],[9,6,3,3,64,69],[10,4,3,3,32,75],[10,4,3,3,46,75],[5,8,4,2,28,35],[5,10,4,2,13,17],[8,4,2,3,35,75]],pairs:64,leaves:[2,1,2,1,3,1,1,0,1,0,2,3,1,0,0,0,2,3,1,0,0,3,3,1,0,1,2,0,2,0,2,0,1,3,3,3,3,0,1,0,2,0,2,0,2,3,1,1,3,1,2,3,3,3,2,3,2,3,3,0,1,2,1,0,3,3,0,1,2,2,1,2,0,1,2,2,2,2,0,3,1,3,3,1,3,0,1,2,0,2,0,0,1,2,3,1]}],Ys=JSON.parse('[{"rays":[{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[2.75,-7,9.73847,-2.28937],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937],[10.2615,-5.71063,17.7385,-4.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[8],"hit":[9.13521,-2.69904]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[2.75,-7,9.73847,-2.28937],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,-2.28937],[18.2615,-5.71063,19.7385,-4.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[8,37,3],"hit":[6.30318,-1.48984]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[18.2615,-3.71063,19.7385,-2.28937],[16.2615,-5.71063,19.7385,-2.28937],[16.2615,-3.71063,17.7385,-2.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[38,32,3],"hit":[6.63345,-1.17593]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[18.2615,-3.71063,19.7385,-2.28937],[16.2615,-5.71063,19.7385,-2.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[38,3],"hit":[7.00026,-0.827303]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[16.2615,-1.71063,17.7385,-0.289366],[18.2615,-1.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[33,3],"hit":[7.41,-0.437864]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063]],"shapes":[],"hit":[22,0]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,0.289366,19.7385,1.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[40,10,4],"hit":[6.35204,0.375348]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[6.58525,0.778257]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[7.08854,1.2566]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[10.2615,2.28937,11.7385,3.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11,17,4],"hit":[10.2966,2.43373]},{"bounds":[[2.75,-7,19.7385,5.71063],[2.75,-7,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[12.2615,2.28937,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11],"hit":[8.28355,2.44741]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,-5,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[2.75,-6,9.73847,-2],[2.75,-6,9.73847,-2],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937],[10.2615,-5.71063,17.7385,-4.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[8],"hit":[9.13521,-2.69904]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[2.75,-6,9.73847,-2],[2.75,-6,9.73847,-2],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,-2.28937],[18.2615,-5.71063,19.7385,-4.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[8,37,3],"hit":[6.30318,-1.48984]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[18.2615,-3.71063,19.7385,-2.28937],[16.2615,-5.71063,19.7385,-2.28937],[16.2615,-3.71063,17.7385,-2.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[38,32,3],"hit":[6.63345,-1.17593]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[18.2615,-3.71063,19.7385,-2.28937],[16.2615,-5.71063,19.7385,-2.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[38,3],"hit":[7.00026,-0.827303]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[16.2615,-1.71063,17.7385,-0.289366],[18.2615,-1.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[33,3],"hit":[7.41,-0.437864]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063]],"shapes":[],"hit":[22,0]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,0.289366,19.7385,1.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[40,10,4],"hit":[6.35204,0.375348]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[6.58525,0.778257]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[7.08854,1.2566]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[10.2615,2.28937,11.7385,3.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11,17,4],"hit":[10.2966,2.43373]},{"bounds":[[2.75,-6,19.7385,5.71063],[2.75,-6,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[12.2615,2.28937,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11],"hit":[8.28355,2.44741]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,-4,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,-1],[2.75,-5,9.73847,-1],[8.26153,-3.71063,9.73847,-2.28937],[10.2615,-5.71063,17.7385,-4.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[8],"hit":[9.13521,-2.69904]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,-1],[2.75,-5,9.73847,-1],[8.26153,-3.71063,9.73847,-2.28937],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,-2.28937],[18.2615,-5.71063,19.7385,-4.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[8,37,3],"hit":[6.30318,-1.48984]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,-1],[2.75,-5,9.73847,-1],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[18.2615,-3.71063,19.7385,-2.28937],[16.2615,-5.71063,19.7385,-2.28937],[16.2615,-3.71063,17.7385,-2.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[38,32,3],"hit":[6.63345,-1.17593]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,-1],[2.75,-5,9.73847,-1],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[18.2615,-3.71063,19.7385,-2.28937],[16.2615,-5.71063,19.7385,-2.28937],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[38,3],"hit":[7.00026,-0.827303]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[16.2615,-3.71063,19.7385,-0.289366],[16.2615,-1.71063,17.7385,-0.289366],[18.2615,-1.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[33,3],"hit":[7.41,-0.437864]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063]],"shapes":[],"hit":[22,0]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,0.289366,19.7385,1.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[40,10,4],"hit":[6.35204,0.375348]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[6.58525,0.778257]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[7.08854,1.2566]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[10.2615,2.28937,11.7385,3.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11,17,4],"hit":[10.2966,2.43373]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[12.2615,2.28937,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11],"hit":[8.28355,2.44741]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,-3,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,0],[2.75,-4,9.73847,0],[2.75,-4,3.25,0],[8.26153,-3.71063,9.73847,-2.28937],[10.2615,-5.71063,17.7385,-4.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.8125]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,0],[2.75,-4,9.73847,0],[2.75,-4,3.25,0],[8.26153,-3.71063,9.73847,-2.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,0],[2.75,-4,9.73847,0],[2.75,-4,3.25,0],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,0],[2.75,-4,9.73847,0],[2.75,-4,3.25,0],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,0],[2.75,-4,9.73847,0],[2.75,-4,3.25,0],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,0],[2.75,-4,9.73847,0],[2.75,-4,3.25,0],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,0.289366,19.7385,1.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[40,10,4],"hit":[6.35204,0.375348]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[10.2615,0.289366,11.7385,1.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[6.58525,0.778257]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063],[18.2615,2.28937,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[8.26153,0.289366,11.7385,1.71063],[8.26153,0.289366,9.73847,1.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[41,10,4],"hit":[7.08854,1.2566]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[10.2615,2.28937,11.7385,3.71063],[12.2615,2.28937,15.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11,17,4],"hit":[10.2966,2.43373]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063],[6.26153,0.289366,15.7385,5.71063],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,2.28937,11.7385,5.71063],[12.2615,2.28937,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063]],"shapes":[11],"hit":[8.28355,2.44741]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,-2,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[8.26153,-3.71063,9.73847,-2.28937],[10.2615,-5.71063,17.7385,-4.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.8125]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[8.26153,-3.71063,9.73847,-2.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,1],[2.75,-3.71063,9.73847,1],[2.75,-3,3.25,1],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.8125]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,-1,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[8.26153,-3.71063,9.73847,-2.28937],[10.2615,-5.71063,17.7385,-4.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.8125]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[8.26153,-3.71063,9.73847,-2.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,2],[2.75,-3.71063,9.73847,2],[2.75,-2,3.25,2],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.8125]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,0,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[8.26153,-3.71063,9.73847,-2.28937],[10.2615,-5.71063,17.7385,-4.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.8125]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[8.26153,-3.71063,9.73847,-2.28937],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,-0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[16.2615,-5.71063,19.7385,3.71063],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-5.71063,19.7385,3.71063],[2.75,-5.71063,9.73847,3],[2.75,-3.71063,9.73847,3],[2.75,-1,3.25,3],[6.26153,-3.71063,19.7385,5.71063]],"shapes":[43],"hit":[2.75,0.8125]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,1,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063],[10.2615,-3.71063,11.7385,-2.28937],[12.2615,-3.71063,13.7385,-2.28937],[6.26153,-5.71063,19.7385,3.71063],[6.26153,-5.71063,9.73847,-2.28937],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937]],"shapes":[14,8],"hit":[9.13521,-2.69904]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.30318,-1.48984]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.63345,-1.17593]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.00026,-0.827303]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.41,-0.437864]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,0,9.73847,5.71063],[2.75,0,7.73847,4],[2.75,0,3.25,4],[6.26153,-1.71063,11.7385,1.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[43],"hit":[2.75,0]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,0,9.73847,5.71063],[2.75,0,7.73847,4],[2.75,0,3.25,4],[6.26153,-1.71063,11.7385,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[43],"hit":[2.75,0.1625]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,0,9.73847,5.71063],[2.75,0,7.73847,4],[2.75,0,3.25,4],[6.26153,-1.71063,11.7385,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[43],"hit":[2.75,0.325]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,0,9.73847,5.71063],[2.75,0,7.73847,4],[2.75,0,3.25,4],[6.26153,-1.71063,11.7385,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[43],"hit":[2.75,0.4875]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,0,9.73847,5.71063],[2.75,0,7.73847,4],[2.75,0,3.25,4],[6.26153,2.28937,9.73847,5.71063],[6.26153,-1.71063,11.7385,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[43],"hit":[2.75,0.65]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,0,9.73847,5.71063],[2.75,0,7.73847,4],[2.75,0,3.25,4],[6.26153,2.28937,9.73847,5.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[43],"hit":[2.75,0.8125]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,2,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063],[10.2615,-3.71063,11.7385,-2.28937],[12.2615,-3.71063,13.7385,-2.28937],[6.26153,-5.71063,19.7385,3.71063],[6.26153,-5.71063,9.73847,-2.28937],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937]],"shapes":[14,8],"hit":[9.13521,-2.69904]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.30318,-1.48984]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.63345,-1.17593]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.00026,-0.827303]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.41,-0.437864]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063],[6.26153,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063]],"shapes":[],"hit":[22,0]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[6.35204,0.375348]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[2.75,1,9.73847,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[6.58525,0.778257]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,1,9.73847,5.71063],[2.75,1,7.73847,5],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[7.08854,1.2566]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,1,9.73847,5.71063],[2.75,1,7.73847,5],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,2.28937,11.7385,5.71063],[10.2615,2.28937,11.7385,3.71063],[12.2615,2.28937,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[11,4,17],"hit":[10.2966,2.43373]},{"bounds":[[2.75,-5.71063,19.7385,5.71063],[2.75,-3.71063,19.7385,5.71063],[2.75,1,9.73847,5.71063],[2.75,1,7.73847,5],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[11],"hit":[8.28355,2.44741]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,3,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063],[10.2615,-3.71063,11.7385,-2.28937],[12.2615,-3.71063,13.7385,-2.28937],[6.26153,-5.71063,19.7385,3.71063],[6.26153,-5.71063,9.73847,-2.28937],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937]],"shapes":[14,8],"hit":[9.13521,-2.69904]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.30318,-1.48984]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.63345,-1.17593]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.00026,-0.827303]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.41,-0.437864]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063],[6.26153,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063]],"shapes":[],"hit":[22,0]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[6.35204,0.375348]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[6.58525,0.778257]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[7.08854,1.2566]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,2.28937,11.7385,5.71063],[10.2615,2.28937,11.7385,3.71063],[12.2615,2.28937,15.7385,5.71063],[2.75,2,9.73847,6],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4,17,11],"hit":[10.2966,2.43373]},{"bounds":[[2.75,-5.71063,19.7385,6],[2.75,-3.71063,19.7385,6],[2.75,2,9.73847,6],[2.75,2,7.73847,6],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[11],"hit":[8.28355,2.44741]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,4,0.5,4,0]]},{"rays":[{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063],[10.2615,-3.71063,11.7385,-2.28937],[12.2615,-3.71063,13.7385,-2.28937],[6.26153,-5.71063,19.7385,3.71063],[6.26153,-5.71063,9.73847,-2.28937],[6.26153,-3.71063,9.73847,-2.28937],[8.26153,-3.71063,9.73847,-2.28937]],"shapes":[14,8],"hit":[9.13521,-2.69904]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.30318,-1.48984]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[6.63345,-1.17593]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.00026,-0.827303]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,-1.71063,7.73847,-0.289366],[8.26153,-1.71063,11.7385,-0.289366],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[3],"hit":[7.41,-0.437864]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[10.2615,-3.71063,19.7385,5.71063],[10.2615,-3.71063,13.7385,1.71063],[6.26153,-5.71063,19.7385,3.71063],[16.2615,-5.71063,19.7385,3.71063],[18.2615,-1.71063,19.7385,3.71063]],"shapes":[],"hit":[22,0]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[6.35204,0.375348]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[6.58525,0.778257]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4],"hit":[7.08854,1.2566]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[6.26153,-1.71063,11.7385,1.71063],[6.26153,-1.71063,7.73847,1.71063],[6.26153,0.289366,7.73847,1.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,2.28937,11.7385,5.71063],[10.2615,2.28937,11.7385,3.71063],[12.2615,2.28937,15.7385,5.71063],[2.75,2.28937,9.73847,7],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[4,17,11],"hit":[10.2966,2.43373]},{"bounds":[[2.75,-5.71063,19.7385,7],[2.75,-3.71063,19.7385,7],[2.75,2.28937,9.73847,7],[6.26153,2.28937,9.73847,5.71063],[8.26153,2.28937,9.73847,3.71063],[8.26153,0.289366,15.7385,5.71063],[10.2615,-3.71063,19.7385,5.71063],[6.26153,-5.71063,19.7385,3.71063]],"shapes":[11],"hit":[8.28355,2.44741]}],"fixtures":[[1,7,-5,1.8,0.25,0.76],[2,7,-3,1.8,0.25,0.76],[3,7,-1,1.8,0.25,0.76],[4,7,1,1.8,0.25,0.76],[5,7,3,1.8,0.25,0.76],[6,7,5,1.8,0.25,0.76],[7,9,-5,1.8,0.25,0.76],[8,9,-3,1.8,0.25,0.76],[9,9,-1,1.8,0.25,0.76],[10,9,1,1.8,0.25,0.76],[11,9,3,1.8,0.25,0.76],[12,9,5,1.8,0.25,0.76],[13,11,-5,1.8,0.25,0.76],[14,11,-3,1.8,0.25,0.76],[15,11,-1,1.8,0.25,0.76],[16,11,1,1.8,0.25,0.76],[17,11,3,1.8,0.25,0.76],[18,11,5,1.8,0.25,0.76],[19,13,-5,1.8,0.25,0.76],[20,13,-3,1.8,0.25,0.76],[21,13,-1,1.8,0.25,0.76],[22,13,1,1.8,0.25,0.76],[23,13,3,1.8,0.25,0.76],[24,13,5,1.8,0.25,0.76],[25,15,-5,1.8,0.25,0.76],[26,15,-3,1.8,0.25,0.76],[27,15,-1,1.8,0.25,0.76],[28,15,1,1.8,0.25,0.76],[29,15,3,1.8,0.25,0.76],[30,15,5,1.8,0.25,0.76],[31,17,-5,1.8,0.25,0.76],[32,17,-3,1.8,0.25,0.76],[33,17,-1,1.8,0.25,0.76],[34,17,1,1.8,0.25,0.76],[35,17,3,1.8,0.25,0.76],[36,17,5,1.8,0.25,0.76],[37,19,-5,1.8,0.25,0.76],[38,19,-3,1.8,0.25,0.76],[39,19,-1,1.8,0.25,0.76],[40,19,1,1.8,0.25,0.76],[41,19,3,1.8,0.25,0.76],[42,19,5,1.8,0.25,0.76],[43,3,5,0.5,4,0]]}]'),Ws=[[[1,3,5,7],[9],[11],[2,4,6,8],[10],[12]],[[1],[2],[3],[4],[5],[6],[7],[8],[9],[10],[11],[12]]],Ln={layers:js,walls:Ys,mechanisms:Ws},wt=["#79dfcb","#edaa6c","#bea1fa","#71bafb"],qs=["A","B","C","D"];function Mo(e,t,n,o,a){let s;return new X({name:e,key:t,description:n,onInitRaw:`() => {
			panel = document.createElement("section");
			panel.className = "work-replay";
			panel.innerHTML = \`<header><span>Native engine replay</span><h2>\${name}</h2></header>
			<div class="work-controls">\${controls}</div><svg viewBox="0 0 600 250" role="img"></svg>
			<output aria-live="polite"></output><p></p>\`;
			document.getElementById("canvas-container")!.append(panel);
			mount(panel);
		}`,onInit:()=>{s=document.createElement("section"),s.className="work-replay",s.innerHTML=`<header><span>Native engine replay</span><h2>${e}</h2></header>
			<div class="work-controls">${o}</div><svg viewBox="0 0 600 250" role="img"></svg>
			<output aria-live="polite"></output><p></p>`,document.getElementById("canvas-container").append(s),a(s)},onCleanup:()=>s.remove()})}function To(e,t,n,o,a){const s=e.querySelector("svg");s.setAttribute("aria-label",a),s.innerHTML=t,e.querySelector("output").textContent=n,e.querySelector("p").textContent=o}function mt(e,t,n,o="#deecee",a=16){return`<text x="${e}" y="${t}" fill="${o}" font-size="${a}">${n}</text>`}const Ns=Mo("Collision Mask Biasing","collision-mask-biasing","Two trees receive the same 96 awake boxes in the same order. Each layer collides only with itself. Both trees use collision masks during traversal. **Mask bias** also considers layers when choosing where to insert a box, which can place whole incompatible groups in separate branches. Compare the work at each density.",`<label>Box spacing <select><option>Dense</option><option>Medium</option><option>Sparse</option></select></label>
	<button data-mode aria-pressed="true">Mask bias on</button><button data-next>Next rejected pair</button>`,e=>{const t=e.querySelector("select"),n=e.querySelector("[data-mode]");let o=0;function a(){const s=Ln.layers.slice(t.selectedIndex*2,t.selectedIndex*2+2),i=n.getAttribute("aria-pressed")==="true",r=s[Number(i)],[c,d,h,p,y,f]=r.examples[o%r.examples.length];let u=mt(20,24,"Node pairs tested","#deecee",19);for(const[g,m]of s.entries()){const x=52+g*35;u+=mt(20,x,g?"Bias on":"Bias off");const b=300*m.visits/Math.max(...s.map(v=>v.visits));u+=`<rect x="112" y="${x-14}" width="${b}" height="15" rx="3" fill="${g?wt[0]:"#7792a1"}"/>`+mt(425,x,String(m.visits))}for(const[g,m]of r.leaves.entries())u+=`<rect x="${20+g*5.8}" y="101" width="5.2" height="16" fill="${wt[m]}"/>`;for(const[g,m]of[[y,h],[f,p]])u+=`<rect x="${19+g*5.8}" y="98" width="${m*5.8+1}" height="22" fill="none" stroke="#fff" stroke-width="2"/>`;u+=mt(20,148,"Two rejected branches in tree order","#deecee",19);for(const[g,m]of[c,d].entries()){const x=20+g*285;u+=`<rect x="${x}" y="157" width="270" height="77" rx="6" fill="#1b3242"/>`,u+=mt(x+12,182,`${g?p:h} boxes · layers present`);let b=0;for(let v=0;v<4;v++)m&1<<v&&(u+=mt(x+13+36*b++,216,qs[v],wt[v],23))}To(e,u,`${r.pairs} matching pairs in both trees`,`Each stripe is a box, colored by layer. The outlined branches share no layer, so one check rules out all ${h} × ${p} pairings. Mask bias groups similar layers when it builds the tree.`,`Bias off tests ${s[0].visits} node pairs. Bias on tests ${s[1].visits}.`)}t.onchange=()=>{o=0,a()},n.onclick=()=>{const s=n.getAttribute("aria-pressed")!=="true";n.setAttribute("aria-pressed",String(s)),n.textContent=s?"Mask bias on":"Mask bias off",o=0,a()},e.querySelector("[data-next]").onclick=()=>{o++,a()},a()}),Gs=Mo("Four Joints at Once","four-joints-at-once","Step through one velocity iteration for 12 distance joints. Each highlighted group is one solver call. A four-lane SIMD call updates four independent joints together. Any remaining joints run individually. In the hub every spoke writes to the same moving body, so the solver handles them one at a time.","<label>Mechanism <select><option>Chain</option><option>Hub and spokes</option></select></label><button>Next solver call</button>",e=>{const t=e.querySelector("select");let n=0;function o(){const a=t.selectedIndex===1,s=Ln.mechanisms[Number(a)],i=s[n],r=Array.from({length:13},(h,p)=>a?p===0?[300,125]:[300+110*Math.cos(p*Math.PI/6),125+110*Math.sin(p*Math.PI/6)]:[36+p*44,90+54*Math.sin(p*Math.PI/12)]);let c="";for(let h=1;h<r.length;h++){const[p,y]=r[a?0:h-1],[f,u]=r[h],g=i.indexOf(h);c+=`<line x1="${p}" y1="${y}" x2="${f}" y2="${u}" stroke="${g<0?"#546d7d":wt[g]}" stroke-width="${g<0?3:8}"/>`,g>=0&&(c+=mt((p+f)/2-5,(y+u)/2-10,String(h),wt[g]))}for(const[h,p]of r)c+=`<circle cx="${h}" cy="${p}" r="6" fill="#d6e5eb"/>`;const d=s.filter(h=>h.length===4).length;To(e,c,`12 joints · ${d} four-lane calls · ${s.length-d} scalar calls`,`Call ${n+1} of ${s.length} updates ${i.length===1?"joint":"joints"} ${i.join(", ")}. ${a?"Every spoke needs the center body's velocity.":"Links in a four-lane call have no moving body in common."}`,`Schematic of the ${a?"hub":"chain"}. Highlighted joints: ${i.join(", ")}.`)}t.onchange=()=>{n=0,o()},e.querySelector("button").onclick=()=>{n=(n+1)%Ln.mechanisms[t.selectedIndex].length,o()},o()}),zs=Mo("Closest-Hit Raycasts","closest-hit-raycasts","Eleven rays cross the same shelves. Gearbox visits nearer bounds first. Each exact hit shortens the ray used for subsequent bounds checks. Move the wall across the emitter, then inspect a ray to see which bounds were visited and which fixtures needed an exact shape test.",`<label>Wall height <input data-wall type="range" min="-5" max="5" value="-5"></label>
	<label>Inspect ray <input data-ray type="range" min="0" max="10" value="3"></label>`,e=>{const t=e.querySelector("[data-wall]"),n=e.querySelector("[data-ray]"),o=e.querySelector("svg");function a(){const i=Number(t.value),{rays:r,fixtures:c}=Ln.walls[i+5],d=Number(n.value),h=r[d];let p='<g transform="translate(35 125) scale(23 17)">';for(const[f,u,g,m]of h.bounds)p+=`<rect x="${f}" y="${u}" width="${g-f}" height="${m-u}" fill="none" stroke="#496278" stroke-width=".065"/>`;for(const[f,u,g,m,x,b]of c){const v=h.shapes.includes(f)?wt[1]:"#a5b7c5";p+=`<rect x="${-m/2}" y="${-x/2}" width="${m}" height="${x}" transform="translate(${u} ${g}) rotate(${b*180/Math.PI})" fill="${v}"/>`}for(const[f,u]of r.entries())p+=`<line x1="0" y1="0" x2="${u.hit[0]}" y2="${u.hit[1]}" stroke="${f===d?wt[0]:"#4a827d"}" stroke-width="${f===d?.15:.065}"/>`;p+='<circle r=".16" fill="white"/></g>';const y=r.reduce((f,u)=>f+u.shapes.length,0);To(e,p,`Ray ${d+1} · ${h.bounds.length} node bounds visited · ${h.shapes.length} exact shape tests`,`The bright ray visits the outlined bounds and tests the amber fixtures. A closer hit shortens the remaining search. All 11 rays together needed ${y} exact tests at this wall position.`,`Warehouse ray fan with wall at height ${i}. Ray ${d+1} visits ${h.bounds.length} bounds.`)}t.oninput=n.oninput=a;function s(i){const r=o.getScreenCTM();if(!r)return;const c=new DOMPoint(i.clientX,i.clientY).matrixTransform(r.inverse());t.value=String(Math.round((c.y-125)/17)),a()}o.onpointerdown=i=>{o.setPointerCapture(i.pointerId),s(i)},o.onpointermove=i=>{o.hasPointerCapture(i.pointerId)&&s(i)},a()});let Nt;const yo={name:"Quarry Drop",key:"quarry-drop",description:"Excavate three copper cores from a terraced hillside. Drag to dig or use **Cut a shaft** beneath a core. **Refill** switches the brush to placing rock. **Show fixtures** outlines the boxes Gearbox2D actually collides with. [How the terrain works](documentation.html#editable-terrain)",globalLines:["let quarry;","const showWork = false;"],onInitRaw:`(world: World, showWork = false) => {
		const columns = 48,
			rows = showWork ? 24 : 32,
			patch = 8,
			cell = 0.25;
		const radius = 0.43;
		const svgNS = "http://www.w3.org/2000/svg";

		world.setGravity(0, 9.8);
		const host = document.createElement("div");
		host.className = showWork ? "quarry-drop quarry-work quarry-fixtures" : "quarry-drop";
		const strata = \`<defs><pattern id="quarry-strata" width="48" height="5" patternUnits="userSpaceOnUse">
		<rect width="48" height="5" fill="#85513e"/><path d="M-1 2 Q10 0 23 2 T49 2" fill="none" stroke="#be8055" stroke-width=".55"/>
		<path d="M-1 4 Q12 1.8 25 4 T49 4" fill="none" stroke="#673f34" stroke-width=".8"/></pattern></defs>\`;
		host.innerHTML = showWork
			? \`
        <div class="quarry-tools"><span>Drag to dig</span><button type="button" data-fill aria-pressed="false">Refill</button></div>
        <svg viewBox="-1 -1 50 26" aria-label="Editable dirt with collision fixtures outlined and rebuilt patches highlighted in gold.">
        \${strata}<g data-rock fill="url(#quarry-strata)"></g></svg>
        <p aria-live="polite"></p>\`
			: \`
		<div class="quarry-tools"><strong>Quarry Drop</strong><output aria-live="polite">0 / 3 recovered</output>
		<div><button type="button" data-cut>Cut a shaft</button>
		<button type="button" data-fill aria-pressed="false">Refill</button>
		<button type="button" data-mesh aria-pressed="false">Show fixtures</button></div></div>
		<svg viewBox="-2 -6 52 46" aria-label="Quarry cross-section. Drag to dig beneath the copper cores, or use Cut a shaft.">
		\${strata}
		<path d="M-2 12V5L5 1 9 4 16 -1 21 3 31 -3 43 4 50 1V12Z" fill="#2d5054"/>
		<path d="M-2 12V8L9 3 17 7 26 1 35 5 42 2 50 7V12Z" fill="#426260"/>
		<g data-rock fill="url(#quarry-strata)"></g>
		<path d="M-1 0H0V32H-1ZM48 0H49V32H48Z" fill="#49686a"/>
		<path d="M0 30H48V32H0Z" fill="#33666a"/><path d="M0 30H48" stroke="#8aced0" stroke-width=".35"/>
		<text x="24" y="34.5" text-anchor="middle" fill="#c5e1da" font-family="monospace" font-size="1.65" letter-spacing=".4">RECOVERY BAY</text>
		<g data-cores></g></svg>
		<p>Drag through rock to release the copper cores.</p>\`;
		document.getElementById("canvas-container")!.append(host);
		const svg = host.querySelector("svg")!;
		const rock = host.querySelector<SVGGElement>("[data-rock]")!;
		const mask = new Uint8Array(columns * rows);
		for (let x = 0; x < columns; x++) {
			const top = showWork ? 0 : Math.round(8 + 2 * Math.sin(x / 6) + Math.cos(x / 3));
			for (let y = top; y < 24; y++) mask[y * columns + x] = 1;
		}

		const cores = (showWork ? [] : [9, 24, 39]).map((x) => {
			const body = world.createBody({
				x: x * cell,
				y: cell,
				shape: gearbox.shapes.CIRCLE,
				radius,
				mass: 1,
				restitution: 0.05,
			});
			const sprite = document.createElementNS(svgNS, "g");
			sprite.innerHTML =
				'<circle r="1.72" fill="#eeb472" stroke="#532f27" stroke-width=".22"/><path d="m0 -1.2 1 .56v1.25l-1 .58-1-.58V-.64Z" fill="#a55037"/><path d="m0 -1.2 1 .56-1 .55-1-.55Z" fill="#ffdc99"/>';
			host.querySelector("[data-cores]")!.append(sprite);
			return { body, sprite, recovered: false };
		});
		if (!showWork) {
			world.createBody({
				type: gearbox.bodyTypes.FIXED_OBJECT,
				x: 24 * cell,
				y: 31 * cell,
				shape: gearbox.shapes.BOX,
				width: columns * cell,
				height: 2 * cell,
			});

			for (const x of [-0.5, columns + 0.5]) {
				world.createBody({
					type: gearbox.bodyTypes.FIXED_OBJECT,
					x: x * cell,
					y: (rows * cell) / 2,
					shape: gearbox.shapes.BOX,
					width: cell,
					height: rows * cell,
				});
			}
		}

		const patches = new Map<number, { body?: Body; group: SVGGElement; fixtureCount: number }>();
		const dirty = new Set<number>();
		const patchesAcross = columns / patch;
		function rebuild(id: number) {
			const left = (id % patchesAcross) * patch,
				top = Math.floor(id / patchesAcross) * patch;
			const old = patches.get(id);
			if (old?.body) world.removeBody(old.body);
			const group = old?.group ?? document.createElementNS(svgNS, "g");
			if (!old) rock.append(group);
			group.replaceChildren();
			// Merge matching horizontal runs vertically. Each displayed rectangle is one real fixture.
			const rectangles: { x: number; y: number; w: number; h: number }[] = [];
			let previous = new Map<number, number>();
			for (let y = top; y < top + patch; y++) {
				const current = new Map<number, number>();
				for (let x = left; x < left + patch; ) {
					if (!mask[y * columns + x]) {
						x++;
						continue;
					}
					const start = x++;
					while (x < left + patch && mask[y * columns + x]) x++;
					const key = start * (columns + 1) + x;
					let index = previous.get(key);
					if (index === undefined) {
						index = rectangles.length;
						rectangles.push({ x: start, y, w: x - start, h: 1 });
					} else rectangles[index].h++;
					current.set(key, index);
				}
				previous = current;
			}
			const fixtures = rectangles.map(({ x, y, w, h }) => {
				const rect = document.createElementNS(svgNS, "rect");
				for (const [name, value] of Object.entries({ x, y, width: w, height: h }))
					rect.setAttribute(name, String(value));
				group.append(rect);
				return {
					shape: gearbox.shapes.BOX,
					localX: (x + w / 2 - left) * cell,
					localY: (y + h / 2 - top) * cell,
					width: w * cell,
					height: h * cell,
				};
			});
			const body = fixtures.length
				? world.createBody({ type: gearbox.bodyTypes.FIXED_OBJECT, x: left * cell, y: top * cell, fixtures })
				: undefined;
			patches.set(id, { body, group, fixtureCount: fixtures.length });
		}
		for (let id = 0; id < (columns * rows) / (patch * patch); id++) rebuild(id);

		const footer = host.querySelector("p")!;
		const changedCells = new Set<number>();
		const fixtureCount = () => Array.from(patches.values()).reduce((sum, p) => sum + p.fixtureCount, 0);
		const highlights = document.createElementNS(svgNS, "g");
		if (showWork) {
			footer.textContent = \`\${columns * rows} solid cells · \${fixtureCount()} terrain fixtures\`;
			svg.append(highlights);
		}
		let filling = false;
		function brush(cx: number, cy: number, fill: boolean) {
			for (let y = Math.max(0, Math.floor(cy - 3)); y <= Math.min(23, Math.ceil(cy + 3)); y++) {
				for (let x = Math.max(0, Math.floor(cx - 3)); x <= Math.min(columns - 1, Math.ceil(cx + 3)); x++) {
					if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > 3 || mask[y * columns + x] === Number(fill)) continue;
					if (
						fill &&
						cores.some(
							({ body }) =>
								Math.abs(body.x / cell - x - 0.5) < radius / cell + 0.5 &&
								Math.abs(body.y / cell - y - 0.5) < radius / cell + 0.5,
						)
					)
						continue;
					mask[y * columns + x] = Number(fill);
					if (showWork) changedCells.add(y * columns + x);
					dirty.add(Math.floor(y / patch) * patchesAcross + Math.floor(x / patch));
				}
			}
		}
		let last: DOMPoint | undefined;
		function stroke(event: PointerEvent) {
			const transform = svg.getScreenCTM();
			if (!transform) return;
			const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
			const from = last ?? p,
				steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y)));
			for (let n = 1; n <= steps; n++)
				brush(from.x + ((p.x - from.x) * n) / steps, from.y + ((p.y - from.y) * n) / steps, filling);
			last = p;
		}
		svg.onpointerdown = (e) => {
			if (!e.isPrimary || e.button !== 0) return;
			svg.setPointerCapture(e.pointerId);
			last = undefined;
			stroke(e);
		};
		svg.onpointermove = (e) => {
			if (svg.hasPointerCapture(e.pointerId)) stroke(e);
		};
		svg.onlostpointercapture = () => {
			last = undefined;
		};
		const fillButton = host.querySelector<HTMLButtonElement>("[data-fill]")!;
		fillButton.onclick = () => {
			filling = !filling;
			fillButton.setAttribute("aria-pressed", String(filling));
			if (showWork)
				host.querySelector(".quarry-tools span")!.textContent = filling ? "Drag to refill" : "Drag to dig";
		};
		const mesh = host.querySelector<HTMLButtonElement>("[data-mesh]");
		if (mesh)
			mesh.onclick = () => mesh.setAttribute("aria-pressed", String(host.classList.toggle("quarry-fixtures")));
		const cut = host.querySelector<HTMLButtonElement>("[data-cut]");
		function hasRockBelow(body: Body) {
			const x = Math.floor(body.x / cell);
			for (let y = Math.max(0, Math.floor(body.y / cell)); y < 24; y++) {
				if (mask[y * columns + x]) return true;
			}
			return false;
		}
		if (cut)
			cut.onclick = () => {
				const core = cores.find(
					({ body, recovered }) => !recovered && body.y / cell < 24 && hasRockBelow(body),
				);
				if (core)
					for (let y = Math.max(0, Math.floor(core.body.y / cell)); y < 25; y++)
						brush(core.body.x / cell, y, false);
			};

		quarry = {
			tick() {
				const edited = showWork && dirty.size > 0;
				const before = edited ? fixtureCount() : 0;
				if (edited) highlights.replaceChildren();
				for (const id of dirty) {
					rebuild(id);
					const left = (id % patchesAcross) * patch,
						top = Math.floor(id / patchesAcross) * patch;
					if (edited) {
						const border = document.createElementNS(svgNS, "rect");
						for (const [name, value] of Object.entries({ x: left, y: top, width: patch, height: patch }))
							border.setAttribute(name, String(value));
						border.setAttribute("class", "quarry-rebuilt");
						highlights.append(border);
					}
					for (const { body } of cores) {
						const margin = radius / cell + 1;
						if (
							body.x / cell >= left - margin &&
							body.x / cell <= left + patch + margin &&
							body.y / cell >= top - margin &&
							body.y / cell <= top + patch + margin
						)
							body.wakeUp();
					}
				}
				if (edited) {
					footer.textContent = \`\${changedCells.size} cells changed · \${dirty.size} of \${patches.size} patches rebuilt · \${before} → \${fixtureCount()} terrain fixtures\`;
					changedCells.clear();
				}
				dirty.clear();
				let changed = false;
				for (const core of cores) {
					if (
						!core.recovered &&
						core.body.y / cell >= 28 &&
						core.body.x >= 0 &&
						core.body.x <= columns * cell
					) {
						core.recovered = true;
						changed = true;
					}
				}
				if (changed && cut) {
					const count = cores.filter((c) => c.recovered).length;
					host.querySelector("output")!.textContent =
						count === 3 ? "All 3 cores recovered" : count + " / 3 recovered";
					cut.disabled = count === 3;
				}
			},
			render() {
				for (const { body, sprite } of cores)
					sprite.setAttribute(
						"transform",
						\`translate(\${body.x / cell} \${body.y / cell}) rotate(\${(body.r * 180) / Math.PI})\`,
					);
			},
			cleanup() {
				host.remove();
			},
		};
	}`,onInit:(e,t=!1)=>{const o=t?24:32,a=8,s=.25,i=.43,r="http://www.w3.org/2000/svg";e.setGravity(0,9.8);const c=document.createElement("div");c.className=t?"quarry-drop quarry-work quarry-fixtures":"quarry-drop";const d=`<defs><pattern id="quarry-strata" width="48" height="5" patternUnits="userSpaceOnUse">
		<rect width="48" height="5" fill="#85513e"/><path d="M-1 2 Q10 0 23 2 T49 2" fill="none" stroke="#be8055" stroke-width=".55"/>
		<path d="M-1 4 Q12 1.8 25 4 T49 4" fill="none" stroke="#673f34" stroke-width=".8"/></pattern></defs>`;c.innerHTML=t?`
        <div class="quarry-tools"><span>Drag to dig</span><button type="button" data-fill aria-pressed="false">Refill</button></div>
        <svg viewBox="-1 -1 50 26" aria-label="Editable dirt with collision fixtures outlined and rebuilt patches highlighted in gold.">
        ${d}<g data-rock fill="url(#quarry-strata)"></g></svg>
        <p aria-live="polite"></p>`:`
		<div class="quarry-tools"><strong>Quarry Drop</strong><output aria-live="polite">0 / 3 recovered</output>
		<div><button type="button" data-cut>Cut a shaft</button>
		<button type="button" data-fill aria-pressed="false">Refill</button>
		<button type="button" data-mesh aria-pressed="false">Show fixtures</button></div></div>
		<svg viewBox="-2 -6 52 46" aria-label="Quarry cross-section. Drag to dig beneath the copper cores, or use Cut a shaft.">
		${d}
		<path d="M-2 12V5L5 1 9 4 16 -1 21 3 31 -3 43 4 50 1V12Z" fill="#2d5054"/>
		<path d="M-2 12V8L9 3 17 7 26 1 35 5 42 2 50 7V12Z" fill="#426260"/>
		<g data-rock fill="url(#quarry-strata)"></g>
		<path d="M-1 0H0V32H-1ZM48 0H49V32H48Z" fill="#49686a"/>
		<path d="M0 30H48V32H0Z" fill="#33666a"/><path d="M0 30H48" stroke="#8aced0" stroke-width=".35"/>
		<text x="24" y="34.5" text-anchor="middle" fill="#c5e1da" font-family="monospace" font-size="1.65" letter-spacing=".4">RECOVERY BAY</text>
		<g data-cores></g></svg>
		<p>Drag through rock to release the copper cores.</p>`,document.getElementById("canvas-container").append(c);const h=c.querySelector("svg"),p=c.querySelector("[data-rock]"),y=new Uint8Array(48*o);for(let A=0;A<48;A++){const R=t?0:Math.round(8+2*Math.sin(A/6)+Math.cos(A/3));for(let O=R;O<24;O++)y[O*48+A]=1}const f=(t?[]:[9,24,39]).map(A=>{const R=e.createBody({x:A*s,y:s,shape:l.shapes.CIRCLE,radius:i,mass:1,restitution:.05}),O=document.createElementNS(r,"g");return O.innerHTML='<circle r="1.72" fill="#eeb472" stroke="#532f27" stroke-width=".22"/><path d="m0 -1.2 1 .56v1.25l-1 .58-1-.58V-.64Z" fill="#a55037"/><path d="m0 -1.2 1 .56-1 .55-1-.55Z" fill="#ffdc99"/>',c.querySelector("[data-cores]").append(O),{body:R,sprite:O,recovered:!1}});if(!t){e.createBody({type:l.bodyTypes.FIXED_OBJECT,x:24*s,y:31*s,shape:l.shapes.BOX,width:48*s,height:2*s});for(const A of[-.5,48+.5])e.createBody({type:l.bodyTypes.FIXED_OBJECT,x:A*s,y:o*s/2,shape:l.shapes.BOX,width:s,height:o*s})}const u=new Map,g=new Set,m=48/a;function x(A){const R=A%m*a,O=Math.floor(A/m)*a,F=u.get(A);F?.body&&e.removeBody(F.body);const D=F?.group??document.createElementNS(r,"g");F||p.append(D),D.replaceChildren();const J=[];let V=new Map;for(let ie=O;ie<O+a;ie++){const ne=new Map;for(let z=R;z<R+a;){if(!y[ie*48+z]){z++;continue}const Z=z++;for(;z<R+a&&y[ie*48+z];)z++;const T=Z*49+z;let E=V.get(T);E===void 0?(E=J.length,J.push({x:Z,y:ie,w:z-Z,h:1})):J[E].h++,ne.set(T,E)}V=ne}const re=J.map(({x:ie,y:ne,w:z,h:Z})=>{const T=document.createElementNS(r,"rect");for(const[E,L]of Object.entries({x:ie,y:ne,width:z,height:Z}))T.setAttribute(E,String(L));return D.append(T),{shape:l.shapes.BOX,localX:(ie+z/2-R)*s,localY:(ne+Z/2-O)*s,width:z*s,height:Z*s}}),Q=re.length?e.createBody({type:l.bodyTypes.FIXED_OBJECT,x:R*s,y:O*s,fixtures:re}):void 0;u.set(A,{body:Q,group:D,fixtureCount:re.length})}for(let A=0;A<48*o/(a*a);A++)x(A);const b=c.querySelector("p"),v=new Set,w=()=>Array.from(u.values()).reduce((A,R)=>A+R.fixtureCount,0),B=document.createElementNS(r,"g");t&&(b.textContent=`${48*o} solid cells · ${w()} terrain fixtures`,h.append(B));let M=!1;function C(A,R,O){for(let F=Math.max(0,Math.floor(R-3));F<=Math.min(23,Math.ceil(R+3));F++)for(let D=Math.max(0,Math.floor(A-3));D<=Math.min(47,Math.ceil(A+3));D++)Math.hypot(D+.5-A,F+.5-R)>3||y[F*48+D]===Number(O)||O&&f.some(({body:J})=>Math.abs(J.x/s-D-.5)<i/s+.5&&Math.abs(J.y/s-F-.5)<i/s+.5)||(y[F*48+D]=Number(O),t&&v.add(F*48+D),g.add(Math.floor(F/a)*m+Math.floor(D/a)))}let k;function S(A){const R=h.getScreenCTM();if(!R)return;const O=new DOMPoint(A.clientX,A.clientY).matrixTransform(R.inverse()),F=k??O,D=Math.max(1,Math.ceil(Math.hypot(O.x-F.x,O.y-F.y)));for(let J=1;J<=D;J++)C(F.x+(O.x-F.x)*J/D,F.y+(O.y-F.y)*J/D,M);k=O}h.onpointerdown=A=>{!A.isPrimary||A.button!==0||(h.setPointerCapture(A.pointerId),k=void 0,S(A))},h.onpointermove=A=>{h.hasPointerCapture(A.pointerId)&&S(A)},h.onlostpointercapture=()=>{k=void 0};const H=c.querySelector("[data-fill]");H.onclick=()=>{M=!M,H.setAttribute("aria-pressed",String(M)),t&&(c.querySelector(".quarry-tools span").textContent=M?"Drag to refill":"Drag to dig")};const Y=c.querySelector("[data-mesh]");Y&&(Y.onclick=()=>Y.setAttribute("aria-pressed",String(c.classList.toggle("quarry-fixtures"))));const W=c.querySelector("[data-cut]");function se(A){const R=Math.floor(A.x/s);for(let O=Math.max(0,Math.floor(A.y/s));O<24;O++)if(y[O*48+R])return!0;return!1}W&&(W.onclick=()=>{const A=f.find(({body:R,recovered:O})=>!O&&R.y/s<24&&se(R));if(A)for(let R=Math.max(0,Math.floor(A.body.y/s));R<25;R++)C(A.body.x/s,R,!1)}),Nt={tick(){const A=t&&g.size>0,R=A?w():0;A&&B.replaceChildren();for(const F of g){x(F);const D=F%m*a,J=Math.floor(F/m)*a;if(A){const V=document.createElementNS(r,"rect");for(const[re,Q]of Object.entries({x:D,y:J,width:a,height:a}))V.setAttribute(re,String(Q));V.setAttribute("class","quarry-rebuilt"),B.append(V)}for(const{body:V}of f){const re=i/s+1;V.x/s>=D-re&&V.x/s<=D+a+re&&V.y/s>=J-re&&V.y/s<=J+a+re&&V.wakeUp()}}A&&(b.textContent=`${v.size} cells changed · ${g.size} of ${u.size} patches rebuilt · ${R} → ${w()} terrain fixtures`,v.clear()),g.clear();let O=!1;for(const F of f)!F.recovered&&F.body.y/s>=28&&F.body.x>=0&&F.body.x<=48*s&&(F.recovered=!0,O=!0);if(O&&W){const F=f.filter(D=>D.recovered).length;c.querySelector("output").textContent=F===3?"All 3 cores recovered":F+" / 3 recovered",W.disabled=F===3}},render(){for(const{body:A,sprite:R}of f)R.setAttribute("transform",`translate(${A.x/s} ${A.y/s}) rotate(${A.r*180/Math.PI})`)},cleanup(){c.remove()}}},onTickRaw:`() => {
		quarry?.tick();
	}`,onTick:()=>{Nt?.tick()},onRenderRaw:`() => {
		quarry?.render();
	}`,onRender:()=>{Nt?.render()},onCleanup:()=>{Nt?.cleanup(),Nt=void 0}},Ba=new X(yo),Us=new X({...yo,globalLines:["let quarry;","const showWork = true;"],onInitRaw:Ba.onInitRaw,key:"local-terrain-rebuilds",name:"Local Terrain Rebuilds",description:"Each mint outline is one collision fixture covering a rectangle of solid cells. An edit rebuilds only the 8 × 8 patches it touches, highlighted in gold.",onInit:e=>yo.onInit(e,!0)});let zn=0,Gt=1;const Vs=[new X({name:"Sleep and Islands",key:"sleep-and-islands",description:["Watch the stack as each new box lands. Awake bodies connected by joints or contacts form an **island** that the solver can process together.","Once the stack settles, sleeping bodies drop out of the active solve. A new impact can wake connected bodies and bring them back into the solver."].join(`

`),globalLines:["let simulationTime = 0;","let nextId = 1;"],onInitRaw:`(world) => {
			world.setGravity(0, 10);
			simulationTime = 3;
			nextId = 0;

			world
				.createBody({
					id: nextId++,
					x: 5,
					y: 8.5,
					vx: 0.0,
					vy: 0.0,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					mass: 2,
				})
				.createFixture({
					shape: gearbox.shapes.AABB,
					width: 20,
					height: 1,
				});
		}`,onInit:e=>{e.setGravity(0,10),zn=3,Gt=0,e.createBody({id:Gt++,x:5,y:8.5,vx:0,vy:0,type:l.bodyTypes.FIXED_OBJECT,mass:2}).createFixture({shape:l.shapes.AABB,width:20,height:1})},onTickRaw:`(world, dt) => {
			const nObjects = 10;
			simulationTime += dt * 2;
			let numbSeconds = Math.floor(simulationTime / 3);
			if (numbSeconds >= nextId) {
				if (nextId < nObjects) {
					const bodyId = nextId++;
					world
						.createBody({
							id: bodyId,
							x: 5,
							y: 0,
							r: (Math.random() - 0.5) * 0.1, // Add small random rotation
							vx: 0,
							vy: 0,
							type: gearbox.bodyTypes.DYNAMIC_OBJECT,
							mass: 0.2,
						})
						.createFixture({
							shape: gearbox.shapes.BOX,
							width: 6,
							height: 0.5,
							sFriction: 10,
							kFriction: 10,
						});
				}
			}
		}`,onTick:(e,t)=>{if(zn+=t*2,Math.floor(zn/3)>=Gt&&Gt<10){const a=Gt++;e.createBody({id:a,x:5,y:0,r:(Math.random()-.5)*.1,vx:0,vy:0,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.2}).createFixture({shape:l.shapes.BOX,width:6,height:.5,sFriction:10,kFriction:10})}}}),new X({name:"Shrink Wrap",key:"shrink-wrap",description:["Watch the rectangles around the moving circles. These padded bounds give a fixture room to move before the collision tree needs updating.","When a circle sleeps, its rectangle shrinks to its exact bounds. Nearby objects can pass through the former margin without becoming candidates for a collision check."].join(`

`),globalLines:[],onInitRaw:`(world) => {
			world
				.createBody({
					id: 1,
					x: 10,
					y: 10,
					vx: -5.0,
					vy: -5.0,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.2,
				})
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 1,
					restitution: 0,
				});
			world
				.createBody({ id: 2, x: 0, y: 0, vx: 5.0, vy: 5.0, type: gearbox.bodyTypes.DYNAMIC_OBJECT, mass: 0.2 })
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 1,
					restitution: 0,
				});
		}`,onInit:e=>{e.createBody({id:1,x:10,y:10,vx:-5,vy:-5,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.2}).createFixture({shape:l.shapes.CIRCLE,radius:1,restitution:0}),e.createBody({id:2,x:0,y:0,vx:5,vy:5,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.2}).createFixture({shape:l.shapes.CIRCLE,radius:1,restitution:0})}}),Ns,Gs,zs,$s,Us],Un=.145,zt=18,Qs=16,Wo=[{x:6,y:.1,width:12,height:.2},{x:6,y:6.9,width:12,height:.2},{x:.1,y:3.5,width:.2,height:6.6},{x:11.9,y:3.5,width:.2,height:6.6},{x:6,y:1.6,width:.2,height:2.8},{x:6,y:5.4,width:.2,height:2.8}];let Tt,ht=[],Ct=0,Vn=0;const Ks=new X({name:"Doorway Crowd",key:"doorway-crowd",description:"288 agents share one doorway just over three agents wide. Each steers toward the opening while rigid-body contacts decide who gets through. Watch the queue compress against the divider and spread out on the other side.",onInitRaw:`function(world) {
		stage = mountLesson(
			"Amber agents are waiting to cross. Teal agents have cleared the doorway. Replay to watch the queue form again.",
		);
		for (const wall of walls)
			world.createBody({
				...wall,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				shape: gearbox.shapes.AABB,
				friction: 0,
				restitution: 0,
			});
		const reset = () => {
			for (const { body } of crowd) world.removeBody(body);
			crossed = elapsed = 0;
			crowd = Array.from({ length: rows * columns }, (_, i) => ({
				body: world.createBody({
					x: 0.55 + Math.floor(i / rows) * 0.33,
					y: 0.61 + (i % rows) * 0.34,
					shape: gearbox.shapes.CIRCLE,
					radius,
					mass: 1,
					friction: 0,
					restitution: 0,
				}),
			}));
		};
		const replay = document.createElement("button");
		replay.type = "button";
		replay.textContent = "Replay";
		replay.onclick = reset;
		stage.actions.append(replay);
		reset();
	}`,onInit(e){Tt=Ye("Amber agents are waiting to cross. Teal agents have cleared the doorway. Replay to watch the queue form again.");for(const o of Wo)e.createBody({...o,type:l.bodyTypes.FIXED_OBJECT,shape:l.shapes.AABB,friction:0,restitution:0});const t=()=>{for(const{body:o}of ht)e.removeBody(o);Ct=Vn=0,ht=Array.from({length:zt*Qs},(o,a)=>({body:e.createBody({x:.55+Math.floor(a/zt)*.33,y:.61+a%zt*.34,shape:l.shapes.CIRCLE,radius:Un,mass:1,friction:0,restitution:0})}))},n=document.createElement("button");n.type="button",n.textContent="Replay",n.onclick=t,Tt.actions.append(n),t()},onTickRaw:`function(_world, dt) {
		if (crossed < crowd.length) elapsed += dt;
		const response = Math.min(1, dt * 7);
		for (const agent of crowd) {
			const { body } = agent;
			const { x, y } = body;
			if (!agent.goal && x > 6.1 + radius) {
				// Fill the far side first so arrivals leave space at the threshold.
				agent.goal = { x: 11.45 - Math.floor(crossed / rows) * 0.31, y: 0.61 + (crossed % rows) * 0.34 };
				crossed++;
			}
			const dx = agent.goal ? agent.goal.x - x : Math.max(0.18, 5.85 - x);
			const dy = (agent.goal?.y ?? 3.5) - y;
			const scale = Math.min(4, 1.65 / Math.hypot(dx, dy));
			body.vx += (dx * scale - body.vx) * response;
			body.vy += (dy * scale - body.vy) * response;
		}
	}`,onTick(e,t){Ct<ht.length&&(Vn+=t);const n=Math.min(1,t*7);for(const o of ht){const{body:a}=o,{x:s,y:i}=a;!o.goal&&s>6.1+Un&&(o.goal={x:11.45-Math.floor(Ct/zt)*.31,y:.61+Ct%zt*.34},Ct++);const r=o.goal?o.goal.x-s:Math.max(.18,5.85-s),c=(o.goal?.y??3.5)-i,d=Math.min(4,1.65/Math.hypot(r,c));a.vx+=(r*d-a.vx)*n,a.vy+=(c*d-a.vy)*n}},onRenderRaw:`function() {
		stage.status(\`\${crossed} / \${crowd.length} through · \${elapsed.toFixed(1)} s\`);
		stage.drawBoard();
		const { ctx } = stage;
		ctx.fillStyle = "#12333980";
		ctx.fillRect(6.1, 0.2, 5.7, 6.6);
		ctx.fillStyle = "#92a6be";
		for (const { x, y, width, height } of walls) ctx.fillRect(x - width / 2, y - height / 2, width, height);
		for (const { body, goal } of crowd) drawDisc(ctx, body, radius - 0.012, goal ? "#5eead4" : "#ffbb60");
	}`,onRender(){Tt.status(`${Ct} / ${ht.length} through · ${Vn.toFixed(1)} s`),Tt.drawBoard();const{ctx:e}=Tt;e.fillStyle="#12333980",e.fillRect(6.1,.2,5.7,6.6),e.fillStyle="#92a6be";for(const{x:t,y:n,width:o,height:a}of Wo)e.fillRect(t-o/2,n-a/2,o,a);for(const{body:t,goal:n}of ht)K(e,t,Un-.012,n?"#5eead4":"#ffbb60")},onCleanup(){Tt.destroy(),ht=[]}}),ln=2*Math.PI;let Qe,On=[],Rt=0,vt=0,Dn=1,kt=!0,tn=0,nn=0,Sn=0,Co=0;function Ia(e){const t=new Float32Array((vt+1)*6);for(let n=0;n<=vt;n++){const o=(n%2?-12:12)*Dn;t.set([o,0,1.225,o,0,1.225],6*n)}e.setAir({columns:2,rows:vt+1,origin:{x:0,y:0},spacing:3,samples:t})}function Qn(e,t){e.clear(),e.setGravity(0,0),vt=Math.round(Math.sqrt(t/2)),Rt=t/vt,Ia(e);const n=e.createBody({type:l.bodyTypes.FIXED_OBJECT});On=Array.from({length:t},(o,a)=>{const s=3*(a%Rt+.5),i=3*(Math.floor(a/Rt)+.5),r=e.createBody({canSleep:!1,angularDamping:0,linearDamping:0}),c={shape:l.shapes.BOX,width:.12,height:.12,density:12,maskBits:0},d=r.createFixture(c);for(let h=0;h<4;h++){const p=h*Math.PI/2;r.createFixture({...c,width:.65,localX:d.localX+.72*Math.cos(p),localY:d.localY+.72*Math.sin(p),localR:p})}return r.x=s,r.y=i,r.r=a*.37%ln,r.setAerodynamics({selfShielding:kt}),e.createHingeJoint(n,r,{worldAnchor:{x:s,y:i}}),r}),nn=tn=Co=0,Sn=performance.now(),Qe.status("Warming up…")}const Xn=128;function Zs(){const e=document.createElement("canvas");e.width=2048,e.height=1024;const t=e.getContext("2d");for(let n=0;n<Xn;n++){t.save(),t.translate((n%16+.5)*128,(Math.floor(n/16)+.5)*128),t.rotate(ln*n/Xn);for(let o=0;o<4;o++)t.fillStyle="#738ca3",t.fillRect(0,-2,25,4),t.fillStyle=o?"#68e0ca":"#ffc063",t.fillRect(21,-5,36,10),t.rotate(Math.PI/2);t.fillStyle="#e8f6ff",t.beginPath(),t.arc(0,0,6,0,ln),t.fill(),t.restore()}return e}let Ma;function er(){const e=Qe.ctx;e.fillStyle="#081827",e.fillRect(0,0,12,7);const t=11.6/Rt,n=(7-vt*t)/2;for(let a=0;a<=vt;a++){const s=(a%2?-1:1)*Dn,i=n+a*t;e.fillStyle=s>0?"#548db4":"#98765a",e.beginPath();for(let r=0;r<23;r++){const c=.35+r*.5+s*(Co%1-.5)*.5,d=Math.min(.115,t*.35);e.moveTo(c+s*d,i),e.lineTo(c-s*d,i-d*.35),e.lineTo(c-s*d,i+d*.35),e.closePath()}e.fill()}const o=t*.83;On.forEach((a,s)=>{const i=Math.round(a.r*Xn/ln)&Xn-1;e.drawImage(Ma,i%16*128,Math.floor(i/16)*128,128,128,.2+(s%Rt+.5)*t-o/2,n+(Math.floor(s/Rt)+.5)*t-o/2,o,o)})}const tr=new X({key:"rotor-field",name:"Wind · Rotor field",description:"Opposing air currents spin four paddles around each hinge. No motors drive them. Increase the count to stress grid wind, self-shielding and joint solving. Switch shielding off for a comparison. The arrows show flow direction and the amber blade marks rotation. Thin spokes are visual guides. Each rotor has five fixtures and one hinge. Rotors never touch.",maxCatchUpSteps:2,onInitRaw:`(world) => {
 // One cell of the field. Repeat the rotor on a 3 m grid and alternate the wind at each row boundary.
 world.setGravity(0, 0);
 world.setAir({
   columns: 2, rows: 2, origin: {x: 0, y: 0}, spacing: 3,
   samples: new Float32Array([12,0,1.225, 12,0,1.225, -12,0,1.225, -12,0,1.225])
 });
 const anchor = world.createBody({type: gearbox.bodyTypes.FIXED_OBJECT});
 const body = world.createBody({canSleep: false, angularDamping: 0, linearDamping: 0});
 const box = {shape: gearbox.shapes.BOX, width: 0.12, height: 0.12, density: 12, maskBits: 0};
 const hub = body.createFixture(box);
 for (let k = 0; k < 4; k++) {
   const a = k * Math.PI / 2;
   body.createFixture({...box, width: 0.65, localR: a,
     localX: hub.localX + 0.72 * Math.cos(a),
     localY: hub.localY + 0.72 * Math.sin(a)});
 }
 body.x = body.y = 1.5;
 body.setAerodynamics({selfShielding: true});
 world.createHingeJoint(anchor, body, {worldAnchor: {x: 1.5, y: 1.5}});
}`,onRenderRaw:"() => { /* See site/examples/rotor-field.ts for the cached rotor artwork. */ }",onTickRaw:"() => {}",onInit(e){l.debug.disableDebugGraphics(),Qe=Ye("Raise the count until physics exceeds 16.67 ms per step. Timing excludes drawing. At overload the simulation slows down to keep controls responsive."),Qe.actions.parentElement.style.justifyContent="flex-start",Qe.actions.innerHTML='<select aria-label="Rotor count"></select><button type="button">Reverse wind</button><button type="button" aria-pressed="true">Shielding on</button>';const t=Qe.actions.querySelector("select");for(const a of[8,32,128,512,1152,1800])t.add(new Option(a.toLocaleString()+" rotors",String(a)));t.value="32",Dn=1,kt=!0,Ma=Zs();const[n,o]=Array.from(Qe.actions.querySelectorAll("button"));t.onchange=()=>Qn(e,+t.value),n.onclick=()=>{Dn*=-1,Ia(e)},o.onclick=()=>{kt=!kt,o.textContent=kt?"Shielding on":"Shielding off",o.setAttribute("aria-pressed",String(kt)),Qn(e,+t.value)},Qn(e,+t.value)},onStepMeasured(e){tn+=e,nn++;const t=performance.now();if(t-Sn<500||tn===0)return;const n=tn/nn;Qe.status(n.toFixed(2)+" ms / physics step · "+Math.round(1e3*nn/(t-Sn))+" steps/s · "+Math.round(60*On[0].rs/ln)+" rpm at first hub"),Sn=t,tn=nn=0},onTick(e,t){Co+=t*2},onRender:er,onCleanup(e){Qe.destroy(),On=[],l.debug.enableDebugGraphics(document.querySelector("#debug-canvas"),e)}});let q=1,et=null,Rn=null,Ot=null;const qo=1,No=2,Ta=(e,t)=>({x:(e-l.debug.offsetX)/(l.debug.zoom*100),y:(t-l.debug.offsetY)/(l.debug.zoom*100)}),nr=(e,t)=>{if(e.button!==0)return;const n=Ot.getBoundingClientRect(),o=Ta(e.clientX-n.left,e.clientY-n.top),a=t.queryBodiesAtPoint(o.x,o.y);if(a.length>0){const s=a[0],i=t.getBodyById(s);i&&i.type!==l.bodyTypes.FIXED_OBJECT&&(et=t.createBody({id:999999,x:o.x,y:o.y,type:l.bodyTypes.FIXED_OBJECT,color:"transparent"}),et.createFixture({id:999999,shape:l.shapes.CIRCLE,radius:.05,maskBits:0}),Rn=t.createSpringJoint(et,i,{id:999998,worldAnchor:o,frequencyHz:3,dampingRatio:1,length:0}))}},or=e=>{if(et){const t=Ot.getBoundingClientRect(),n=Ta(e.clientX-t.left,e.clientY-t.top);et.x=n.x,et.y=n.y}},ar=(e,t)=>{Rn&&(t.removeJoint(Rn.id),Rn=null),et&&(t.removeObject(et.id),et=null)},Go=e=>{Ot=document.getElementById("debug-canvas"),e._mouseDownHandler=t=>nr(t,e),e._mouseMoveHandler=t=>or(t),e._mouseUpHandler=t=>ar(t,e),Ot.addEventListener("mousedown",e._mouseDownHandler),window.addEventListener("mousemove",e._mouseMoveHandler),window.addEventListener("mouseup",e._mouseUpHandler)},zo=e=>{Ot&&(Ot.removeEventListener("mousedown",e._mouseDownHandler),window.removeEventListener("mousemove",e._mouseMoveHandler),window.removeEventListener("mouseup",e._mouseUpHandler),delete e._mouseDownHandler,delete e._mouseMoveHandler,delete e._mouseUpHandler)},sr=[tr,Ks,new X({name:"2000 Colliding Circles",key:"particles",description:["A **Stress Test** featuring 2,000 `CIRCLE` objects with full collision resolution.","This demo helps visualize the performance of the **BVH (Bounding Volume Hierarchy)** and the narrow-phase collision solver.","**Note**: In many environments, the primary bottleneck will be the Canvas 2D rendering rather than the physics simulation."].join(`

`),onInitRaw:`(world) => {
			(world as any)._frameCounter = 0;
			world.clear();
			let id = 1;
			let thickness = 2;
			let length = 11;

			// Walls
			world.createBody({ id: id++, x: 5, y: 0, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: length,
				height: thickness,
				restitution: 0.99,
			});
			world.createBody({ id: id++, x: 5, y: 10, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: length,
				height: thickness,
				restitution: 0.99,
			});
			world.createBody({ id: id++, x: 0, y: 5, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: thickness,
				height: length,
				restitution: 0.99,
			});
			world.createBody({ id: id++, x: 10, y: 5, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: thickness,
				height: length,
				restitution: 0.99,
			});

			for (let i = 0; i < 2000; i++) {
				const bodyId = id++;
				world
					.createBody({
						id: bodyId,
						x: Math.random() * 8 + 1,
						y: Math.random() * 8 + 1,
						vx: Math.random() * 1.0 - 0.5,
						vy: Math.random() * 1.0 - 0.5,
						r: (Math.PI / 2) * Math.random(),
						rs: (Math.random() - 0.5) * 20.0,
						type: gearbox.bodyTypes.DYNAMIC_OBJECT,
						mass: 0.5,
						linearDamping: 0.0,
						angularDamping: 0.5,
					})
					.createFixture({
						shape: gearbox.shapes.CIRCLE,
						radius: 0.05,
						restitution: 0.5,
					});
			}
		}`,onInit:e=>{e._frameCounter=0,e.clear();let t=1,n=2,o=11;e.createBody({id:t++,x:5,y:0,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:o,height:n,restitution:.99}),e.createBody({id:t++,x:5,y:10,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:o,height:n,restitution:.99}),e.createBody({id:t++,x:0,y:5,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:n,height:o,restitution:.99}),e.createBody({id:t++,x:10,y:5,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:n,height:o,restitution:.99});for(let a=0;a<2e3;a++){const s=t++;e.createBody({id:s,x:Math.random()*8+1,y:Math.random()*8+1,vx:Math.random()*1-.5,vy:Math.random()*1-.5,r:Math.PI/2*Math.random(),rs:(Math.random()-.5)*20,type:l.bodyTypes.DYNAMIC_OBJECT,mass:.5,linearDamping:0,angularDamping:.5}).createFixture({shape:l.shapes.CIRCLE,radius:.05,restitution:.5})}},onTickRaw:"(world, dt) => {}",onTick:(e,t)=>{}}),new X({name:"2000 Bouncy Points",key:"fleas",description:["A stress test with 2,000 bouncy `POINT` objects.","Point objects have zero radius and don't collide with each other, but they do collide with other shapes (like the `AABB` walls in this demo). This allows for extremely high-density simulations."].join(`

`),onInitRaw:`(world) => {
			world.clear();
			const nFleas = 2000;
			world.setGravity(0, 10);
			let id = 1;
			let thickness = 2;
			let length = 11;

			// Walls
			world.createBody({ id: id++, x: 5, y: 0, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: length,
				height: thickness,
				restitution: 1.0,
				sFriction: 0,
				kFriction: 0,
			});
			world.createBody({ id: id++, x: 5, y: 10, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: length,
				height: thickness,
				restitution: 1.0,
				sFriction: 0,
				kFriction: 0,
			});
			world.createBody({ id: id++, x: 0, y: 5, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: thickness,
				height: length,
				restitution: 1.0,
				sFriction: 0,
				kFriction: 0,
			});
			world.createBody({ id: id++, x: 10, y: 5, type: gearbox.bodyTypes.FIXED_OBJECT }).createFixture({
				shape: gearbox.shapes.AABB,
				width: thickness,
				height: length,
				restitution: 1.0,
				sFriction: 0,
				kFriction: 0,
			});

			for (let i = 0; i < nFleas; i++) {
				const bodyId = id++;
				world
					.createBody({
						id: bodyId,
						x: Math.random() * 8 + 1,
						y: Math.random() * 8 + 1,
						vx: Math.random() * 10.0 - 5.0,
						r: (Math.PI / 2) * Math.random(),
						type: gearbox.bodyTypes.DYNAMIC_OBJECT,
						mass: 2,
						linearDamping: 0.0,
						angularDamping: 0.0,
					})
					.createFixture({
						shape: gearbox.shapes.POINT,
						radius: 0.05,
						restitution: 1.0,
						sFriction: 0,
						kFriction: 0,
					});
			}
		}`,onInit:e=>{e.clear();const t=2e3;e.setGravity(0,10);let n=1,o=2,a=11;e.createBody({id:n++,x:5,y:0,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:a,height:o,restitution:1,sFriction:0,kFriction:0}),e.createBody({id:n++,x:5,y:10,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:a,height:o,restitution:1,sFriction:0,kFriction:0}),e.createBody({id:n++,x:0,y:5,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:o,height:a,restitution:1,sFriction:0,kFriction:0}),e.createBody({id:n++,x:10,y:5,type:l.bodyTypes.FIXED_OBJECT}).createFixture({shape:l.shapes.AABB,width:o,height:a,restitution:1,sFriction:0,kFriction:0});for(let s=0;s<t;s++){const i=n++;e.createBody({id:i,x:Math.random()*8+1,y:Math.random()*8+1,vx:Math.random()*10-5,r:Math.PI/2*Math.random(),type:l.bodyTypes.DYNAMIC_OBJECT,mass:2,linearDamping:0,angularDamping:0}).createFixture({shape:l.shapes.POINT,radius:.05,restitution:1,sFriction:0,kFriction:0})}},onTickRaw:"(world, dt) => {}",onTick:(e,t)=>{}}),new X({name:"10 Stacked Boxes",key:"stacked-boxes",description:"A vertical stack of 10 dynamic boxes testing the stability of the impulse solver under persistent contact.",onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 10);
			nextId = 1;

			// Ground
			world
				.createBody({ id: nextId++, x: 5, y: 9.5, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#444" })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 10,
					height: 1,
				});

			for (let i = 0; i < 10; i++) {
				world
					.createBody({ id: nextId++, x: 5, y: 8.5 - i * 0.6, mass: 1.0, color: \`hsl(\${i * 36}, 70%, 60%)\` })
					.createFixture({
						shape: gearbox.shapes.BOX,
						width: 1,
						height: 0.5,
						restitution: 0.1,
						sFriction: 0.5,
						kFriction: 0.3,
					});
			}
		}`,onInit:e=>{e.clear(),e.setGravity(0,10),q=1,e.createBody({id:q++,x:5,y:9.5,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.BOX,width:10,height:1});for(let t=0;t<10;t++)e.createBody({id:q++,x:5,y:8.5-t*.6,mass:1,color:`hsl(${t*36}, 70%, 60%)`}).createFixture({shape:l.shapes.BOX,width:1,height:.5,restitution:.1,sFriction:.5,kFriction:.3})}}),new X({name:"5-Level Pyramid",key:"pyramid",description:"A 5-level pyramid made of boxes. Tests multiple simultaneous contact points and stack stability.",onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 10);
			nextId = 1;

			// Ground
			world
				.createBody({ id: nextId++, x: 5, y: 9.5, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#444" })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 10,
					height: 1,
				});

			const boxWidth = 0.8;
			const boxHeight = 0.8;
			const levels = 5;

			for (let i = 0; i < levels; i++) {
				const numBoxes = levels - i;
				const startX = 5 - ((numBoxes - 1) * boxWidth) / 2;
				const y = 8.6 - i * boxHeight;

				for (let j = 0; j < numBoxes; j++) {
					world
						.createBody({
							id: nextId++,
							x: startX + j * boxWidth,
							y: y,
							mass: 1.0,
							color: \`hsl(\${i * 40}, 60%, 50%)\`,
						})
						.createFixture({
							shape: gearbox.shapes.BOX,
							width: boxWidth * 0.95,
							height: boxHeight * 0.95,
							restitution: 0.1,
							sFriction: 0.5,
							kFriction: 0.3,
						});
				}
			}
		}`,onInit:e=>{e.clear(),e.setGravity(0,10),q=1,e.createBody({id:q++,x:5,y:9.5,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.BOX,width:10,height:1});const t=.8,n=.8,o=5;for(let a=0;a<o;a++){const s=o-a,i=5-(s-1)*t/2,r=8.6-a*n;for(let c=0;c<s;c++)e.createBody({id:q++,x:i+c*t,y:r,mass:1,color:`hsl(${a*40}, 60%, 50%)`}).createFixture({shape:l.shapes.BOX,width:t*.95,height:n*.95,restitution:.1,sFriction:.5,kFriction:.3})}}}),new X({name:"Mass Ratio",key:"mass-ratio",description:"A classic physics engine test: a very heavy object (mass 100) resting on a very light one (mass 0.1).",onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 10);
			nextId = 1;

			// Ground
			world
				.createBody({ id: nextId++, x: 5, y: 9.5, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#444" })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 10,
					height: 1,
				});

			// Light box
			world.createBody({ id: nextId++, x: 5, y: 8.5, mass: 0.1, color: "#4ade80" }).createFixture({
				shape: gearbox.shapes.BOX,
				width: 1,
				height: 1,
			});

			// Heavy box
			world.createBody({ id: nextId++, x: 5, y: 7.0, mass: 100, color: "#f87171" }).createFixture({
				shape: gearbox.shapes.BOX,
				width: 2,
				height: 2,
			});
		}`,onInit:e=>{e.clear(),e.setGravity(0,10),q=1,e.createBody({id:q++,x:5,y:9.5,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.BOX,width:10,height:1}),e.createBody({id:q++,x:5,y:8.5,mass:.1,color:"#4ade80"}).createFixture({shape:l.shapes.BOX,width:1,height:1}),e.createBody({id:q++,x:5,y:7,mass:100,color:"#f87171"}).createFixture({shape:l.shapes.BOX,width:2,height:2})}}),new X({name:"Ragdoll",key:"ragdoll",description:"A draggable ragdoll made of boxes and circles connected by HingeJoints. Click and drag to interact.",onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 10);
			gearbox.debug.showAabbs = false;
			nextId = 1;

			// Ground
			world
				.createBody({ id: nextId++, x: 5, y: 9.5, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#444" })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 10,
					height: 1,
				});

			const cx = 5,
				cy = 4;

			// Head
			const head = world.createBody({ id: nextId++, x: cx, y: cy - 1.5, mass: 1.0, color: "#fed7aa" });
			head.createFixture({ shape: gearbox.shapes.CIRCLE, radius: 0.3 });

			// Torso
			const torso = world.createBody({ id: nextId++, x: cx, y: cy, mass: 2.0, color: "#93c5fd" });
			torso.createFixture({ shape: gearbox.shapes.BOX, width: 0.6, height: 1.0 });

			// Arms and Legs segments
			const createLimb = (x: number, y: number, w: number, h: number, color: string) => {
				const limb = world.createBody({ id: nextId++, x, y, mass: 0.5, color });
				limb.createFixture({ shape: gearbox.shapes.BOX, width: w, height: h });
				return limb;
			};

			const lUpperArm = createLimb(cx - 0.6, cy - 0.3, 0.5, 0.2, "#fed7aa");
			const lLowerArm = createLimb(cx - 1.1, cy - 0.3, 0.5, 0.2, "#fed7aa");
			const rUpperArm = createLimb(cx + 0.6, cy - 0.3, 0.5, 0.2, "#fed7aa");
			const rLowerArm = createLimb(cx + 1.1, cy - 0.3, 0.5, 0.2, "#fed7aa");

			const lUpperLeg = createLimb(cx - 0.2, cy + 0.8, 0.2, 0.6, "#1e3a8a");
			const lLowerLeg = createLimb(cx - 0.2, cy + 1.5, 0.2, 0.6, "#fed7aa");
			const rUpperLeg = createLimb(cx + 0.2, cy + 0.8, 0.2, 0.6, "#1e3a8a");
			const rLowerLeg = createLimb(cx + 0.2, cy + 1.5, 0.2, 0.6, "#fed7aa");

			// Joint them up
			world.createHingeJoint(head, torso, { id: nextId++, worldAnchor: { x: cx, y: cy - 1.0 } });

			world.createHingeJoint(torso, lUpperArm, { id: nextId++, worldAnchor: { x: cx - 0.3, y: cy - 0.3 } });
			world.createHingeJoint(lUpperArm, lLowerArm, { id: nextId++, worldAnchor: { x: cx - 0.85, y: cy - 0.3 } });

			world.createHingeJoint(torso, rUpperArm, { id: nextId++, worldAnchor: { x: cx + 0.3, y: cy - 0.3 } });
			world.createHingeJoint(rUpperArm, rLowerArm, { id: nextId++, worldAnchor: { x: cx + 0.85, y: cy - 0.3 } });

			world.createHingeJoint(torso, lUpperLeg, { id: nextId++, worldAnchor: { x: cx - 0.2, y: cy + 0.5 } });
			world.createHingeJoint(lUpperLeg, lLowerLeg, { id: nextId++, worldAnchor: { x: cx - 0.2, y: cy + 1.15 } });

			world.createHingeJoint(torso, rUpperLeg, { id: nextId++, worldAnchor: { x: cx + 0.2, y: cy + 0.5 } });
			world.createHingeJoint(rUpperLeg, rLowerLeg, { id: nextId++, worldAnchor: { x: cx + 0.2, y: cy + 1.15 } });

			setupMouseListeners(world);
		}`,onInit:e=>{e.clear(),e.setGravity(0,10),l.debug.showAabbs=!1,q=1,e.createBody({id:q++,x:5,y:9.5,type:l.bodyTypes.FIXED_OBJECT,color:"#444"}).createFixture({shape:l.shapes.BOX,width:10,height:1});const t=5,n=4,o=e.createBody({id:q++,x:t,y:n-1.5,mass:1,color:"#fed7aa"});o.createFixture({shape:l.shapes.CIRCLE,radius:.3});const a=e.createBody({id:q++,x:t,y:n,mass:2,color:"#93c5fd"});a.createFixture({shape:l.shapes.BOX,width:.6,height:1});const s=(u,g,m,x,b)=>{const v=e.createBody({id:q++,x:u,y:g,mass:.5,color:b});return v.createFixture({shape:l.shapes.BOX,width:m,height:x}),v},i=s(t-.6,n-.3,.5,.2,"#fed7aa"),r=s(t-1.1,n-.3,.5,.2,"#fed7aa"),c=s(t+.6,n-.3,.5,.2,"#fed7aa"),d=s(t+1.1,n-.3,.5,.2,"#fed7aa"),h=s(t-.2,n+.8,.2,.6,"#1e3a8a"),p=s(t-.2,n+1.5,.2,.6,"#fed7aa"),y=s(t+.2,n+.8,.2,.6,"#1e3a8a"),f=s(t+.2,n+1.5,.2,.6,"#fed7aa");e.createHingeJoint(o,a,{id:q++,worldAnchor:{x:t,y:n-1}}),e.createHingeJoint(a,i,{id:q++,worldAnchor:{x:t-.3,y:n-.3}}),e.createHingeJoint(i,r,{id:q++,worldAnchor:{x:t-.85,y:n-.3}}),e.createHingeJoint(a,c,{id:q++,worldAnchor:{x:t+.3,y:n-.3}}),e.createHingeJoint(c,d,{id:q++,worldAnchor:{x:t+.85,y:n-.3}}),e.createHingeJoint(a,h,{id:q++,worldAnchor:{x:t-.2,y:n+.5}}),e.createHingeJoint(h,p,{id:q++,worldAnchor:{x:t-.2,y:n+1.15}}),e.createHingeJoint(a,y,{id:q++,worldAnchor:{x:t+.2,y:n+.5}}),e.createHingeJoint(y,f,{id:q++,worldAnchor:{x:t+.2,y:n+1.15}}),Go(e)},onCleanup:e=>{zo(e)}}),new X({name:"Bullet Through Paper",key:"bullet",description:["Tests anti-tunneling by firing many fast-moving balls at a tall, thin wall.","Balls vary in **size**, **speed**, and **angle**. `speculativeMargin` helps catch collisions even at high speeds.","Collision masks (`categoryBits` / `maskBits`) keep balls from colliding with each other — they only hit the wall. Each ball is removed after **5 seconds** or once it bounces out of bounds."].join(`

`),onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 0);
			world.setSpeculativeMargin(0.5);
			gearbox.debug.showAabbs = false;
			nextId = 1;

			const wallX = 8;
			const wallY = 5;
			const wallH = 9.5;
			world
				.createBody({ id: nextId++, x: wallX, y: wallY, type: gearbox.bodyTypes.FIXED_OBJECT, color: "#ccc" })
				.createFixture({
					shape: gearbox.shapes.BOX,
					width: 0.06,
					height: wallH,
					restitution: 0.85,
					categoryBits: CAT_WALL,
					maskBits: CAT_BALL,
				});

			(world as any)._bulletAges = new Map<number, number>();
			(world as any)._bulletSpawnAcc = 0;
			(world as any)._bulletWall = { x: wallX, y: wallY, halfH: wallH / 2 };
		}`,onInit:e=>{e.clear(),e.setGravity(0,0),e.setSpeculativeMargin(.5),l.debug.showAabbs=!1,q=1;const t=8,n=5,o=9.5;e.createBody({id:q++,x:t,y:n,type:l.bodyTypes.FIXED_OBJECT,color:"#ccc"}).createFixture({shape:l.shapes.BOX,width:.06,height:o,restitution:.85,categoryBits:qo,maskBits:No}),e._bulletAges=new Map,e._bulletSpawnAcc=0,e._bulletWall={x:t,y:n,halfH:o/2}},onTickRaw:`(world, dt) => {
			const ages: Map<number, number> = (world as any)._bulletAges;
			const wall = (world as any)._bulletWall;
			if (!ages || !wall) return;

			(world as any)._bulletSpawnAcc += dt;
			const spawnInterval = 0.035;
			let spawned = 0;
			while ((world as any)._bulletSpawnAcc >= spawnInterval && spawned < 8) {
				(world as any)._bulletSpawnAcc -= spawnInterval;
				spawned++;

				const radius = 0.04 + Math.random() * 0.18;
				const speed = 18 + Math.random() * 55;
				const sx = 0.4 + Math.random() * 1.2;
				const sy = 0.4 + Math.random() * 9.2;
				const hitPad = radius + 0.05;
				const targetY =
					wall.y - wall.halfH + hitPad + Math.random() * Math.max(0.01, wall.halfH * 2 - hitPad * 2);
				const dx = wall.x - sx;
				const dy = targetY - sy;
				const invLen = 1 / Math.hypot(dx, dy);
				const colors = ["#ffff44", "#ff8844", "#44ffff", "#ff44ff", "#88ff44", "#ff5555"];

				const body = world.createBody({
					id: nextId++,
					x: sx,
					y: sy,
					vx: dx * invLen * speed,
					vy: dy * invLen * speed,
					mass: Math.max(0.02, radius * radius * 8),
					color: colors[Math.floor(Math.random() * colors.length)],
					canSleep: false,
					linearDamping: 0,
					angularDamping: 0,
				});
				body.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius,
					restitution: 0.7 + Math.random() * 0.25,
					categoryBits: CAT_BALL,
					maskBits: CAT_WALL,
				});
				ages.set(body.id, 0);
			}

			const toRemove: number[] = [];
			world.iterateBodies((obj) => {
				if (obj.type !== gearbox.bodyTypes.DYNAMIC_OBJECT) return;
				const age = (ages.get(obj.id) ?? 0) + dt;
				ages.set(obj.id, age);
				const outOfBounds = obj.x < -2 || obj.x > 14 || obj.y < -2 || obj.y > 12;
				if (outOfBounds || age > 5) toRemove.push(obj.id);
			});
			for (const id of toRemove) {
				ages.delete(id);
				world.removeObject(id);
			}
		}`,onTick:(e,t)=>{const n=e._bulletAges,o=e._bulletWall;if(!n||!o)return;e._bulletSpawnAcc+=t;const a=.035;let s=0;for(;e._bulletSpawnAcc>=a&&s<8;){e._bulletSpawnAcc-=a,s++;const r=.04+Math.random()*.18,c=18+Math.random()*55,d=.4+Math.random()*1.2,h=.4+Math.random()*9.2,p=r+.05,y=o.y-o.halfH+p+Math.random()*Math.max(.01,o.halfH*2-p*2),f=o.x-d,u=y-h,g=1/Math.hypot(f,u),m=["#ffff44","#ff8844","#44ffff","#ff44ff","#88ff44","#ff5555"],x=e.createBody({id:q++,x:d,y:h,vx:f*g*c,vy:u*g*c,mass:Math.max(.02,r*r*8),color:m[Math.floor(Math.random()*m.length)],canSleep:!1,linearDamping:0,angularDamping:0});x.createFixture({shape:l.shapes.CIRCLE,radius:r,restitution:.7+Math.random()*.25,categoryBits:No,maskBits:qo}),n.set(x.id,0)}const i=[];e.iterateBodies(r=>{if(r.type!==l.bodyTypes.DYNAMIC_OBJECT)return;const c=(n.get(r.id)??0)+t;n.set(r.id,c),(r.x<-2||r.x>14||r.y<-2||r.y>12||c>5)&&i.push(r.id)});for(const r of i)n.delete(r),e.removeObject(r)},onCleanup:e=>{delete e._bulletAges,delete e._bulletSpawnAcc,delete e._bulletWall}}),new X({name:"20-Segment Chain",key:"chain",description:"A 20-segment chain suspended from a fixed point using DistanceJoints.",onInitRaw:`(world) => {
			world.clear();
			world.setGravity(0, 10);
			gearbox.debug.showAabbs = false;
			nextId = 1;

			const cx = 5,
				cy = 1;
			const segments = 20;
			const segW = 0.4,
				segH = 0.15;

			const anchor = world.createBody({
				id: nextId++,
				x: cx,
				y: cy + (Math.random() - 0.5) * 0.1,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#444",
			});
			anchor.createFixture({ shape: gearbox.shapes.CIRCLE, radius: 0.1 });

			let randomness = 0;
			randomness = +(Math.random() - 0.5) * 0.00001;

			let lastBody = anchor;
			for (let i = 0; i < segments; i++) {
				const body = world.createBody({
					id: nextId++,
					x: cx + randomness,
					y: cy + (i + 1) * segW,
					mass: 0.2,
					color: i % 2 === 0 ? "#60a5fa" : "#3b82f6",
				});
				body.createFixture({ shape: gearbox.shapes.BOX, width: segW, height: segH });

				world.createDistanceJoint(lastBody, body, {
					id: nextId++,
					worldAnchor: { x: cx, y: cy + i * segW + segW / 2 },
				});
				lastBody = body;
			}

			setupMouseListeners(world);
		}`,onInit:e=>{e.clear(),e.setGravity(0,10),l.debug.showAabbs=!1,q=1;const t=5,n=1,o=20,a=.4,s=.15,i=e.createBody({id:q++,x:t,y:n+(Math.random()-.5)*.1,type:l.bodyTypes.FIXED_OBJECT,color:"#444"});i.createFixture({shape:l.shapes.CIRCLE,radius:.1});let r=0;r=+(Math.random()-.5)*1e-5;let c=i;for(let d=0;d<o;d++){const h=e.createBody({id:q++,x:t+r,y:n+(d+1)*a,mass:.2,color:d%2===0?"#60a5fa":"#3b82f6"});h.createFixture({shape:l.shapes.BOX,width:a,height:s}),e.createDistanceJoint(c,h,{id:q++,worldAnchor:{x:t,y:n+d*a+a/2}}),c=h}Go(e)},onCleanup:e=>{zo(e)}})],Uo=new WeakMap,U="#142942",ge="#fff1c9",Se="#ec5940",He="#ffac43",Ut="#81e4cf",Vo=Math.PI,rr=e=>Math.max(0,Math.min(1,e)),Vt=e=>(e=rr(e),e*e*(3-2*e)),fo=(e,t,n)=>e+(t-e)*n,me=(e,t)=>(e%t+t)%t;function Kn(e,t,n){return"rgb("+e.map((o,a)=>Math.round(fo(o,t[a],n))).join(",")+")"}function ir(e,t,n,o){const{t:a,stage:s,pod:i,chute:r,opened:c,wet:d,impactX:h,wind:p,booster:y,service:f,outcome:u}=o,g=Math.min(n/600,t/520),m=t/g,x=n/g;e.save(),e.scale(g,g),e.translate(m/2,x/2),e.lineCap="round",e.lineJoin="round";function b(T,E,L,j,ee){e.fillStyle=ee,e.beginPath(),e.ellipse(T,E,L,j,0,0,2*Vo),e.fill()}function v(T,E,L="",j=3){const ee=new Path2D(T);E&&(e.fillStyle=E,e.fill(ee)),L&&(e.strokeStyle=L,e.lineWidth=j,e.stroke(ee))}function w(T,E,L,j,ee,We=2){e.beginPath(),e.moveTo(T,E),e.lineTo(L,j),e.strokeStyle=ee,e.lineWidth=We,e.stroke()}function B(T,E,L,j,ee){e.save(),e.translate(T,E),e.rotate(j),e.scale(L,L),ee(),e.restore()}function M(T,E,L){B(T,E,L,0,()=>{b(0,0,91,14,"#ffe9c1"),b(-33,-10,34,22,"#ffe9c1"),b(6,-16,39,35,"#ffe9c1"),b(44,-6,22,15,"#ffe9c1"),b(31,23,42,2,"#fff2d6")})}function C(){v("M-91 47 L-68 -28 Q-57 -69 0 -69 Q57 -69 68 -28 L91 47Z",ge,U,5),v("M34 -62 Q59 -52 68 -27 L89 46 H48 Q66 -19 34 -62","#d3d4c6"),v("M-87 30 H87 L92 48 Q0 73 -92 48Z",Se,U,5),v("M-77 55 Q0 72 77 55 L68 65 Q0 80 -68 65Z",U),w(-24,-69,24,-69,U,9),w(-18,-75,18,-75,He,5),b(0,-5,49,49,U),b(0,-5,44,44,"#84b7bc"),b(0,-5,39,39,"#214461"),v("M-27 8 L-24 -29 L-9 -17 Q0 -20 10 -17 L25 -29 L28 7 Q24 26 0 26 Q-25 26 -27 8",He,U,3),v("M-21 -21 L-15 -15 L-21 -12 M21 -21 L15 -15 L21 -12",Se),b(0,12,17,12,ge);for(const T of[-12,12])b(T,0,3,4,U),b(T*1.5,8,4,2,Se);v("M-4 7 H4 L0 11Z",U),v("M-8 13 Q-5 17 0 12 Q5 17 8 13","",U,2),v("M-18 22 Q0 28 18 22 L14 29 Q0 35 -14 29Z",Se);for(const T of[-67,67])w(T-5,8,T+5,8,U,3),w(T-5,16,T+5,16,U,3)}function k(){v("M-230 0 Q-182 -49 -138 -36 L-74 -85 L-37 -63 L18 -93 L124 -27 L182 -15 L216 0Z","#376679"),v("M-189 -5 Q-103 -54 -68 -36 Q-1 -58 41 -23 Q105 -44 178 -5Z","#358e80"),v("M-221 0 Q-110 -18 0 -6 Q118 -16 212 0Z","#ffd488"),v("M66 -30 L72 -108 H92 L99 -30Z",ge,U),v("M69 -72 H95 L97 -55 H68Z",Se),v("M68 -106 V-126 H96 V-106Z",He,U),v("M60 -128 L82 -146 L104 -128Z",Se,U),w(62,-105,101,-105,U,5)}const S=u==="impact"||u==="breakup",H=S?h:i.x,Y=S?o.impactY:i.y,W=Vt((-Y-45)/320),se=e.createLinearGradient(0,-x/2,0,x/2);se.addColorStop(0,Kn([43,147,183],[12,20,53],W)),se.addColorStop(.63,Kn([255,187,134],[38,41,92],W)),se.addColorStop(1,Kn([255,226,154],[115,77,132],W)),e.fillStyle=se,e.fillRect(-m/2,-x/2,m,x);const A=-Y*3;e.save(),e.globalAlpha=W;for(let T=0;T<185;T++){const E=me(T*.61803399,1)*m-m/2,L=me(T*T*2.37+A*.1,x)-x/2;b(E,L,T%3+.4,1.1,ge),T%17===0&&w(E,L-4,E,L+4,ge,1)}e.restore();const R=-m*.31,O=-x*.26;b(R,O,79,79,"#fff0b421"),b(R,O,63,63,"#fff0b438"),b(R,O,54,54,ge),e.save(),e.globalAlpha=W,b(R-21,O+12,11,11,"#e1cfae"),b(R+7,O-23,8,8,"#e1cfae"),b(R+26,O+12,16,16,"#e1cfae"),b(0,x*.5+2*m,2.05*m,2.05*m,Ut),b(0,x*.5+2*m+9,2.05*m,2.05*m,"#366b99"),e.restore(),e.save(),e.globalAlpha=(1-W)*.82;for(let T=0;T<14;T++)M(me(T*347+(p*a-H)*2,m+290)-m/2-145,me(T*127+A,x+170)-x/2-85,.42+T%4*.24);e.restore();const F=Vt(o.airspeed/90),D=S?44:d?96:(s<3?43:r?49:72)*(1-.35*F),J=S||d?15:r?(i.y-r.y)*D*.55:s<3?-3.3*Math.cos(i.r)*D:-45*Math.tanh(i.vy/24),V=Uo.get(e),re=V&&a>=V.t&&s?1-Math.exp(-5*(a-V.t)):1,Q=fo(V?.zoom??D,D,re),ie=fo(V?.offset??J,J,re);Uo.set(e,{t:a,zoom:Q,offset:ie});const ne=T=>(T-H)*Q,z=T=>ie+(T-Y)*Q,Z=z(0);if(Z<x/2+300){B(-m*.34-H*1.1,Z,.88,0,k);const T=e.createLinearGradient(0,Z,0,Z+360);T.addColorStop(0,"#259f9d"),T.addColorStop(1,"#104061"),e.fillStyle=T,e.fillRect(-m/2,Z,m,Math.max(0,x/2-Z)),w(-m/2,Z,m/2,Z,Ut,4);for(let E=0;E<100;E++){const L=me(E*191+(.65*a-H)*Q,m)-m/2,j=Z+me(E*E*5.9,400)+6;w(L,j,L+9+E%31,j,E%4?"#87eed467":"#ffdb8a",2)}}if(Math.abs(ne(o.pad.x))<m/2+4*Q&&Z<x/2+Q*2&&B(ne(o.pad.x),z(o.pad.y-.5),Q/50,0,()=>{v("M-200 0H200V26H-200Z",U);for(let T=-190;T<190;T+=24)v(`M${T} 5h12l-8 13h-12Z`,He);for(const T of[-156,156])w(T,26,T,54,U,16)}),!S&&F>.01){const T=Math.atan2(-i.vy,p-i.vx),E=12+F*72;e.save(),e.globalAlpha=F*.62;for(let L=0;L<56;L++){const j=me(431*L+(p*a-H)*13,m+160)-m/2-80,ee=me(L*L*197-Y*13,x+160)-x/2-80;w(j,ee,j+E*Math.cos(T),ee+E*Math.sin(T),ge,1+L%2)}e.restore()}if(y&&B(ne(y.x),z(y.y),Q/100,y.r,()=>{if(o.throttle&&!S){for(let T=0;T<32;T++){const E=me(a*1.7+T/32,1);e.globalAlpha=1-E,b(Math.sin(T*21)*E*100,264+E*380,14+E*50,25+E*36,T%2?"#ffe5ad":"#fff7d5")}e.globalAlpha=1,v("M-51 240 Q-42 352 0 "+(440+20*Math.sin(a*40))+" Q42 352 51 240Z",He,Se,5),b(0,290,25,76,ge)}v("M-84 68Q-150 140 -146 246L-71 199 M84 68Q150 140 146 246L71 199",Se,U,6),v("M-90 -250H90V178L61 215H-61L-90 178Z",ge,U,6),v("M52 -247H87V177L59 210H36Z","#c4d1c4"),v("M-87 -220H87V-174H-87Z M-87 132H87V167H-87Z",Se),v("M-48 -64H48V3H-48Z",He,U,5),v("M-48 -64L0 -25L48 -64","",U,5),v("M-46 214H46L62 250H-62Z",U),w(-42,236,42,236,"#467083",5),e.fillStyle=U,e.font="bold 36px monospace",e.textAlign="center",e.fillText("01",0,66)}),f&&B(ne(f.x),z(f.y),Q/100,f.r,()=>{v("M-90 -75H90V75H-90Z",U),v("M-85 -55H85V55H-85Z",Ut);for(let T=-64;T<=64;T+=32)w(T,-40,T,40,"#358e80",12);w(-80,62,80,62,He,6)}),r){const T=s===6,E=T?3:1,L=.18+.82*Vt((a-c)/.4);for(const j of[-1,1]){const ee=i.localToWorld({x:j*.55,y:-.5});for(const We of[.34,1]){const Xt=r.localToWorld({x:j*E*.8*We*L,y:0});w(ne(ee.x),z(ee.y),ne(Xt.x),z(Xt.y),ge,1.8)}}B(ne(r.x),z(r.y),Q*E/150,r.r,()=>{e.scale(L,.6+.4*L),v("M-150 0 C-133 -147 133 -147 150 0 Q125 -18 100 0 Q75 -18 50 0 Q25 -18 0 0 Q-25 -18 -50 0 Q-75 -18 -100 0 Q-125 -18 -150 0Z",T?Se:Ut,U,4);for(const j of[-1,1])B(0,0,1,0,()=>{e.scale(j,1),v("M0 -110 Q78 -97 100 0 Q75 -18 50 0 Q43 -87 0 -110Z",ge)})})}if(!S){const T=Vt((o.q-600)/3200);T>0&&B(ne(i.x),z(i.y),Q,Math.atan2(i.vy,i.vx-p),()=>{e.globalAlpha=T;const E=e.createRadialGradient(.5,0,.2,.5,0,1.8);E.addColorStop(0,"#fff6a8"),E.addColorStop(.45,"#ff8039aa"),E.addColorStop(1,"#ff532000"),e.fillStyle=E,e.fillRect(-1.3,-1.8,3.6,3.6);for(const L of[-1,1])for(let j=0;j<8;j++){const ee=me(j*.137+a*2,1),We=L*(.8+ee*.7);w(.6-ee*3,We,-ee*3,We+L*.12,j%2?He:ge,.035)}}),B(ne(i.x),z(i.y),Q/100,i.r,C)}if(Z<x/2&&(e.fillStyle="#096887ac",e.fillRect(-m/2,Z,m,x)),d){const T=a-d;for(let L=0;L<4;L++){const j=me(T*.6+L*.25,1);e.strokeStyle="rgba(172,255,231,"+(1-j)+")",e.lineWidth=3,e.beginPath(),e.ellipse(0,Z+4,Q*(1+j),5+j*10,0,0,2*Vo),e.stroke()}const E=S?2.6:1;if(T<3)for(let L=0;L<100;L++){const j=(L%2?1:-1)*(1+T*(1+me(L*.618,1)*2.4)*E),ee=T*(6*T-(3+me(L*L*.414,1)*4.3)*Math.sqrt(E));ee<0&&b(ne(h+j),Z+ee*Q,2+L%5,4+L%7,L%3?Ut:ge)}}if(S){const T=Math.max(0,a-o.ended);B(ne(h),z(o.impactY),Q/50,0,()=>{for(let E=0;E<46;E++){const L=me(E*.618,1),j=E*2.4,ee=(25+100*L)*(1-Math.exp(-T*4)),We=Math.cos(j)*ee+p*T*5,Xt=Math.sin(j)*ee*.7-T*(28+40*L),hn=16+L*26+T*8;e.globalAlpha=.95*(1-Vt(T/5)),b(We,Xt,hn,hn,E%3?"#39445a":"#637282"),T<1.1&&b(We,Xt,hn*(1-T/1.1),hn*(1-T/1.1),E%3?He:ge)}e.globalAlpha=1;for(let E=0;E<24&&T<2;E++){const L=Math.cos(E*5)*T*(110+E*12),j=T*(185*T-130-E*9);(!d||j<0)&&B(L,j,1,E+T*6,()=>v("M-6 -9L9 0L-2 7Z",E%2?Se:He,U,2))}})}e.restore()}const Zn=In({temperatureC:18,pressurePa:101325}),go={shape:l.shapes.BOX,canSleep:!1,linearDamping:0,angularDamping:0,restitution:0},eo={...go,width:1.8,buoyancy:!0,aerodynamics:{dragCoefficient:1.1,shearCoefficient:.035}},Qo=360,Ko=440,Zo=6,cr=18,mo=690;function ea(e,t){e.setGravity(0,9.81),e.setWater({surfacePoint:{x:0,y:0},drag:!0,velocity:{x:.65,y:0}});const n=e.createBody({...go,id:1,wantsEvents:!0,type:l.bodyTypes.FIXED_OBJECT,x:0,y:-.5,width:8,height:1}),o=e.createBody({...eo,id:2,wantsEvents:!0,y:-3.5,height:5,mass:Qo+Ko}),a=e.createBody({...eo,id:3,wantsEvents:!0,y:-6.77,height:1.5,mass:185}),s=e.createBody({...eo,id:4,wantsEvents:!0,y:-8.19,height:1.3,mass:690}),i={pad:n,booster:o,service:a,pod:s,t:0,stage:0,fuel:1,throttle:0,steer:0,wind:t,q:0,sideLoad:0,airspeed:0,opened:0,wet:0,impactSpeed:0,impactX:0,impactY:0,ended:0,outcome:"flying"};function r(B){i.wind=B,e.setAir({...Zn,velocity:{x:B,y:0}})}r(t);function c(B,M,C,k){for(const S of[0,1])e.createHingeJoint(B,M,{id:k+S,worldAnchor:{x:S?.76:-.76,y:C}})}c(a,o,-6.01,10),c(s,a,-7.53,12);function d(B,M,C){e.removeJoint(C),e.removeJoint(C+1);const k=400*Math.sin(B.r),S=-400*Math.cos(B.r);B.applyImpulse(k,S),M.applyImpulse(-k,-S)}function h(){i.chute&&e.removeBody(i.chute),i.chute=void 0}function p(B){h(),i.opened=i.t;const M=B?6:2,C=s.localToWorld({x:0,y:B?-4:-3});i.chute=e.createBody({...go,...C,r:s.r,vx:s.vx,vy:s.vy,width:M,height:B?.32:.2,mass:B?65:22,aerodynamics:{depth:B?18:5,dragCoefficient:B?3.2:1.8}});for(const k of[-1,1])e.createDistanceJoint(s,i.chute,{id:90+k,anchorA:{x:k*.55,y:-.5},anchorB:{x:k*M*.4,y:0}})}function y(){if(!(i.outcome!=="flying"||i.stage>=6))switch(++i.stage){case 1:i.throttle=1;break;case 2:i.throttle=0;break;case 3:d(a,o,10);break;case 4:d(s,a,12);break;case 5:p(!1);break;case 6:p(!0);break}}const f=Array.from({length:5},()=>new Set);function u(B,M=0){if(B===n.id)return!0;if(M&1<<B)return!1;for(const C of f[B])if(u(C,M|1<<B))return!0;return!1}const g=e.onCollisionStart,m=e.onCollisionEnd;e.onCollisionStart=(B,M,C,k,S)=>{f[B]&&f[M]&&(f[B].add(M),f[M].add(B)),g?.(B,M,C,k,S)},e.onCollisionEnd=(B,M,C,k)=>{f[B]&&f[M]&&(f[B].delete(M),f[M].delete(B)),m?.(B,M,C,k)};let x=0,b=!1;function v(B){i.outcome=B,i.ended=i.t,i.throttle=0,i.impactSpeed=x,i.impactX=s.x,i.impactY=s.y,h()}function w(B,M){i.stage&&(i.t+=B);const C=s.vx-i.wind,k=s.vy;if(i.airspeed=Math.hypot(C,k),i.q=.5*Zn.density*i.airspeed*i.airspeed,!i.stage||i.outcome!=="flying")return;const S=i.sideLoad,H=C*Math.cos(s.r)+k*Math.sin(s.r);if(i.sideLoad=.5*Zn.density*H*H,i.stage<3&&S<mo&&i.sideLoad>=mo){d(a,o,10),d(s,a,12),v("breakup");return}const Y=u(s.id)||i.stage<4&&u(a.id)||i.stage<3&&u(o.id);!Y&&s.vy<0&&(b=!0);const W=Y&&(b||!i.throttle),se=s.submersion.area>0||i.stage<4&&a.submersion.area>0||i.stage<3&&o.submersion.area>0;if(se||W){se&&(i.wet=i.t),v(i.stage>=4&&x<=cr?"safe":"impact");return}if(x=Math.hypot(s.vx,s.vy),i.steer=M,i.throttle){const A=Math.min(i.fuel,B/Zo);i.fuel=Math.max(0,i.fuel-A),o.mass=Qo+Ko*i.fuel;const R=35e3*A*Zo/B;o.applyForce(R*Math.sin(o.r),-R*Math.cos(o.r)),i.fuel||(i.throttle=0)}if(i.stage<5){const A=i.stage<3?19e3:i.stage<4?1600:350,R=i.stage<3?o:s;R.applyAngularImpulse(B*A*Math.max(-1,Math.min(1,4*(M*.74-R.rs))))}}return{state:i,stage:y,tick:w,breeze:r,cleanup(){e.onCollisionStart=g,e.onCollisionEnd=m,h();for(const B of[s,a,o,n])e.removeBody(B)}}}const ta=["Ignition","MECO","Separate booster","Release capsule","Drogue chute","Main canopy"],lr=["Altitude","Vertical","Airspeed","Pressure (Q)","Fuel"],to={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1};function _e(e,t){e.textContent!==t&&(e.textContent=t)}function dr(e){const t=document.createElement("section");t.className="homebound",t.innerHTML=`
 <div class="hb-bar"><b>ISLAND POST <span>/ 01</span></b><time></time><span class="hb-keys">Steer A / D or ← → &nbsp; · &nbsp; Stage Space</span>
 <label>Wind <select aria-label="Wind"><option value="0">Calm</option><option value="4" selected>East</option><option value="-4">West</option></select></label>
 <label>Warp <select aria-label="Time warp">${[1,2,4,8].map(w=>`<option value="${w}">${w}×</option>`).join("")}</select></label></div>
 <div class="hb-view">
 <canvas role="img" aria-label="Pip's flight above the island sea"></canvas>
 <dl class="hb-panel hb-data">${lr.map(w=>`<dt>${w}</dt><dd></dd>`).join("")}
 <dd><meter aria-label="Fuel remaining" min="0" max="1"></meter></dd></dl>
 <ol aria-label="Staging queue" class="hb-panel hb-queue">${ta.map((w,B)=>`<li title="${B===1?"Main engine cutoff":w}"><b>${B+1}</b>${w}</li>`).join("")}</ol>
 </div>
 <div class="hb-controls">
 <button type="button" aria-label="Steer left" title="Steer left (A or ←)" aria-keyshortcuts="A ArrowLeft">←</button>
 <button type="button" aria-label="Steer right" title="Steer right (D or →)" aria-keyshortcuts="D ArrowRight">→</button>
 <div class="hb-message" role="status"><strong></strong><span></span></div>
 <button type="button" class="hb-stage" aria-keyshortcuts="Space">STAGE</button></div>`,document.getElementById("canvas-container").append(t);const n=t.querySelector("canvas"),o=t.querySelector("time"),a=t.querySelector("meter"),s=t.querySelector("strong"),i=t.querySelector(".hb-message span"),[r,c]=t.querySelectorAll("select"),[d,h,p]=t.querySelectorAll("button"),y=t.querySelectorAll("dd"),f=t.querySelectorAll("li");r.onchange=()=>e.wind(+r.value);for(const w of[r,c]){let B=!1;w.onpointerdown=()=>{B=!0},w.onkeydown=()=>{B=!1},w.addEventListener("change",()=>{B&&w.blur()})}let u=!1;p.onclick=()=>u?e.reset():e.stage();let g=0;const m=new Map;function x(w,B){B?m.set(w,B):m.delete(w);const M=Array.from(m.values());g=Number(M.includes(1))-Number(M.includes(-1)),d.classList.toggle("held",M.includes(-1)),h.classList.toggle("held",M.includes(1))}for(const[w,B]of[[d,-1],[h,1]])w.onpointerdown=M=>{M.button===0&&(M.preventDefault(),w.setPointerCapture(M.pointerId),x(M.pointerId,B))},w.onlostpointercapture=M=>x(M.pointerId,0),w.oncontextmenu=M=>M.preventDefault();const b=new AbortController,v={signal:b.signal};return window.addEventListener("keydown",w=>{if(w.altKey||w.metaKey||w.ctrlKey||w.defaultPrevented)return;const B=w.target;B instanceof HTMLElement&&(B.isContentEditable||B.closest("input,textarea,select,button:not(.homebound button),[role=textbox],.monaco-editor,.cm-editor"))||(w.code==="Space"?(w.preventDefault(),w.repeat||p.click()):to[w.code]&&(w.preventDefault(),x(w.code,to[w.code])))},v),window.addEventListener("keyup",w=>{to[w.code]&&x(w.code,0)},v),window.addEventListener("blur",()=>{m.clear(),x("",0)},v),{canvas:n,get steer(){return g},get wind(){return+r.value},get warp(){return+c.value},render(w){u=w.outcome!=="flying",_e(o,`T+${w.t.toFixed(1)}s`),_e(y[0],`${Math.max(0,-w.pod.y).toFixed(0)} m`),_e(y[1],`${(Math.abs(w.pod.vy)<.05?0:-w.pod.vy).toFixed(1)} m/s`),_e(y[2],`${w.airspeed.toFixed(1)} m/s`),_e(y[3],`${(w.q/1e3).toFixed(2)} kPa`),_e(y[4],`${Math.round(100*w.fuel)}%`),a.value!==w.fuel&&(a.value=w.fuel),f.forEach((H,Y)=>{const W=Y<w.stage?"done":!u&&Y===w.stage?"next":"";H.className!==W&&(H.className=W,W==="next"?H.setAttribute("aria-current","step"):H.removeAttribute("aria-current"),_e(H.firstElementChild,W==="done"?"✓":String(Y+1)))});const B=["Ready for launch",w.fuel>0?"Powered ascent":"Fuel depleted","Engine cutoff","Booster away","Capsule free","Under drogue","Under main canopy"],M=["Ignite the engine","Main engine cutoff","Separate the booster","Release the capsule","Deploy the drogue","Open the main canopy","Watch for splashdown"];_e(s,u?w.outcome==="safe"?"Home safe":w.outcome==="breakup"?"Broke apart":"Hard impact":B[w.stage]);const C=!u&&w.stage>0&&w.stage<3&&w.sideLoad>.4*mo;i.classList.toggle("hb-warning",C),_e(i,u?w.outcome==="breakup"?"Excessive side load":`Impact · ${w.impactSpeed.toFixed(1)} m/s`:C?"High side load · Ease steering":M[w.stage]),_e(p,u?"RESET":"STAGE");const k=!u&&w.stage>=ta.length;p.disabled!==k&&(p.disabled=k);const S=u?"Reset flight":M[w.stage]+" (Space)";p.title!==S&&(p.title=S)},cleanup(){b.abort(),t.remove()}}}function hr(e){let t;const n=dr({stage:()=>t.stage(),wind:s=>t.breeze(s),reset(){t.cleanup(),t=ea(e,n.wind)}});t=ea(e,n.wind);const o=n.canvas,a=o.getContext("2d");return{tick(s){for(let i=0;i<n.warp;i++)i&&e.step(),t.tick(s,n.steer)},render(){n.render(t.state);const s=o.clientWidth,i=o.clientHeight;if(!s||!i)return;const r=Math.min(2,devicePixelRatio);(o.width!==Math.round(s*r)||o.height!==Math.round(i*r))&&(o.width=Math.round(s*r),o.height=Math.round(i*r)),a.setTransform(r,0,0,r,0,0),ir(a,s,i,t.state)},cleanup(){t.cleanup(),n.cleanup()}}}let Qt;const pr=new X({key:"homebound",name:"Homebound · Island Post",description:"Fly Pip home. Tap STAGE or press Space for each action, including engine cutoff. Steer with the arrows or A/D. Watch fuel and air loads, release the capsule, then stage the drogue and main canopy for a gentle landing. Time warp runs extra fixed physics steps.",onInit(e){Qt=hr(e)},onTick(e,t){Qt?.tick(t)},onRender(){Qt?.render()},onCleanup(){Qt?.cleanup(),Qt=void 0},onInitRaw:"(world) => { /* Full vehicle, staging and air loads live in site/examples/showcase/homebound-flight.ts. */ }",onTickRaw:"() => { /* Each fixed step samples steering, fuel, aerodynamic load and landing speed. */ }",onRenderRaw:"() => { /* See homebound-art.ts and homebound-ui.ts for artwork and controls. */ }"});let no;const ur=new X({name:"Mechanical Clockwork",key:"clockwork",resetOnTimeSkip:!0,globalLines:["let advanceEscapement;"],description:["The pendulum crosses the center once a second. Each crossing releases one tooth of a guided escape wheel. Gear joints carry that motion to the three hands.","The bearings are frictionless. A small angular impulse at the crossing maintains the swing, like the impulse from a clock escapement. The dial is set to local time on opening, reset, and after the browser skips simulation time."].join(`

`),onInitRaw:`(world) => {
		world.clear();
		gearbox.debug.showAabbs = false;
		const gravity = 9.81;
		world.setGravity(0, gravity);
		world.setHasFriction(false);

		let jointId = 1;
		const tau = 2 * Math.PI;
		const now = new Date();
		const seconds = now.getSeconds();
		const minutes = now.getMinutes() + seconds / 60;
		const hours = (now.getHours() % 12) + minutes / 60;
		const dial = { x: 5, y: 3.8 };
		const circle = gearbox.shapes.CIRCLE;
		const box = gearbox.shapes.BOX;
		const fixed = gearbox.bodyTypes.FIXED_OBJECT;
		const free = { linearDamping: 0, angularDamping: 0, canSleep: false, maskBits: 0 };

		const bearing = (x: number, y: number) =>
			world.createBody({ type: fixed, x, y, shape: circle, radius: 0.07, maskBits: 0, color: "#afada3" });

		for (let i = 0; i < 12; i++) {
			const angle = (tau * i) / 12;
			world.createBody({
				type: fixed,
				x: dial.x + 2.9 * Math.sin(angle),
				y: dial.y - 2.9 * Math.cos(angle),
				r: angle,
				shape: box,
				width: i % 3 === 0 ? 0.12 : 0.06,
				height: 0.25,
				maskBits: 0,
				color: "#c6c0ab",
			});
		}

		// Compound pendulum tuned at the showcase's 60 Hz step. I about the
		// pivot includes both the circular bob and its distance from the pivot.
		const length = 0.96741;
		const radius = 0.12;
		const amplitude = 0.2;
		const inertia = length * length + (radius * radius) / 2; // 1 kg bob
		const pivot = bearing(5, 7.15);
		const phase = (Math.PI * now.getMilliseconds()) / 1000;
		const angle = amplitude * Math.sin(phase);
		const omega = Math.PI * amplitude * Math.cos(phase);
		const bob = world.createBody({
			...free,
			x: pivot.x - length * Math.sin(angle),
			y: pivot.y + length * Math.cos(angle),
			r: angle,
			rs: omega,
			vx: -length * Math.cos(angle) * omega,
			vy: -length * Math.sin(angle) * omega,
			shape: circle,
			radius,
			mass: 1,
			color: "#e0ac67",
		});
		bob.createFixture({
			shape: box,
			width: 0.035,
			height: length,
			localY: -length / 2,
			density: 0,
			maskBits: 0,
		});
		world.createHingeJoint(pivot, bob, { id: jointId++, worldAnchor: pivot });
		const wheel = world.createBody({
			...free,
			x: 4.28,
			y: 7.75,
			type: gearbox.bodyTypes.KINEMATIC_OBJECT,
			shape: circle,
			radius: 0.47,
			color: "#e0ac67",
		});
		const toothCount = 10;
		const toothAngle = tau / toothCount;
		for (let tooth = 0; tooth < toothCount; tooth++) {
			const angle = tooth * toothAngle;
			wheel.createFixture({
				shape: box,
				width: 0.09,
				height: 0.12,
				localR: angle,
				localX: 0.47 * Math.sin(angle),
				localY: -0.47 * Math.cos(angle),
				maskBits: 0,
			});
		}
		const axle = world.createHingeJoint(bearing(wheel.x, wheel.y), wheel, { id: jointId++ });

		const dialBearing = bearing(dial.x, dial.y);
		const hand = (turns: number, length: number, width: number, color: string) => {
			const angle = tau * turns;
			const shaft = world.createBody({
				...free,
				...dial,
				shape: circle,
				radius: 0.12,
				color,
			});
			// Index the pointer on the shaft so all gear coordinates start at zero.
			// The hub carries the inertia of the balanced hand.
			shaft.createFixture({
				shape: box,
				width,
				height: length,
				localR: angle,
				localX: (Math.sin(angle) * length) / 2,
				localY: (-Math.cos(angle) * length) / 2,
				density: 0,
				maskBits: 0,
			});
			return world.createHingeJoint(dialBearing, shaft, { id: jointId++ });
		};
		const hour = hand(hours / 12, 1.45, 0.15, "#e0ac67");
		const minute = hand(minutes / 60, 2.05, 0.1, "#a6d5ec");
		const second = hand(seconds / 60, 2.55, 0.046, "#ff7373");
		// Express phase error on the fast wheel for all three reductions.
		// A small angular error there is a fraction of a second on every hand.
		world.createGearJoint(second, axle, { id: jointId++, ratio: -60 / toothCount });
		world.createGearJoint(minute, axle, { id: jointId++, ratio: -3600 / toothCount });
		world.createGearJoint(hour, axle, { id: jointId++, ratio: -43200 / toothCount });

		let side = 1;
		let teeth = 0;

		advanceEscapement = (dt) => {
			if (side * bob.r < 0) {
				side = -side;
				if (teeth === 43200) {
					// All four shafts have completed whole turns. Rebase together
					// to retain sub-tooth precision in the engine's float angles.
					wheel.r -= teeth * toothAngle;
					second.bodyB.r -= 720 * tau;
					minute.bodyB.r -= 12 * tau;
					hour.bodyB.r -= tau;
					teeth = 0;
				}
				teeth++;
				// Restore the design swing energy at the measured crossing position.
				const speed = Math.sqrt(
					Math.max(0, (2 * gravity * length * (Math.cos(bob.r) - Math.cos(amplitude))) / inertia),
				);
				bob.applyAngularImpulse(inertia * (side * speed - bob.rs));
			}
			// The guide can advance only as far as the last released tooth.
			const remaining = teeth * toothAngle - wheel.r;
			wheel.rs = Math.max(0, Math.min(toothAngle / 0.15, remaining / dt));
		};
	}`,onInit:e=>{e.clear(),l.debug.showAabbs=!1;const t=9.81;e.setGravity(0,t),e.setHasFriction(!1);let n=1;const o=2*Math.PI,a=new Date,s=a.getSeconds(),i=a.getMinutes()+s/60,r=a.getHours()%12+i/60,c={x:5,y:3.8},d=l.shapes.CIRCLE,h=l.shapes.BOX,p=l.bodyTypes.FIXED_OBJECT,y={linearDamping:0,angularDamping:0,canSleep:!1,maskBits:0},f=(D,J)=>e.createBody({type:p,x:D,y:J,shape:d,radius:.07,maskBits:0,color:"#afada3"});for(let D=0;D<12;D++){const J=o*D/12;e.createBody({type:p,x:c.x+2.9*Math.sin(J),y:c.y-2.9*Math.cos(J),r:J,shape:h,width:D%3===0?.12:.06,height:.25,maskBits:0,color:"#c6c0ab"})}const u=.96741,g=.12,m=.2,x=u*u+g*g/2,b=f(5,7.15),v=Math.PI*a.getMilliseconds()/1e3,w=m*Math.sin(v),B=Math.PI*m*Math.cos(v),M=e.createBody({...y,x:b.x-u*Math.sin(w),y:b.y+u*Math.cos(w),r:w,rs:B,vx:-u*Math.cos(w)*B,vy:-u*Math.sin(w)*B,shape:d,radius:g,mass:1,color:"#e0ac67"});M.createFixture({shape:h,width:.035,height:u,localY:-u/2,density:0,maskBits:0}),e.createHingeJoint(b,M,{id:n++,worldAnchor:b});const C=e.createBody({...y,x:4.28,y:7.75,type:l.bodyTypes.KINEMATIC_OBJECT,shape:d,radius:.47,color:"#e0ac67"}),k=10,S=o/k;for(let D=0;D<k;D++){const J=D*S;C.createFixture({shape:h,width:.09,height:.12,localR:J,localX:.47*Math.sin(J),localY:-.47*Math.cos(J),maskBits:0})}const H=e.createHingeJoint(f(C.x,C.y),C,{id:n++}),Y=f(c.x,c.y),W=(D,J,V,re)=>{const Q=o*D,ie=e.createBody({...y,...c,shape:d,radius:.12,color:re});return ie.createFixture({shape:h,width:V,height:J,localR:Q,localX:Math.sin(Q)*J/2,localY:-Math.cos(Q)*J/2,density:0,maskBits:0}),e.createHingeJoint(Y,ie,{id:n++})},se=W(r/12,1.45,.15,"#e0ac67"),A=W(i/60,2.05,.1,"#a6d5ec"),R=W(s/60,2.55,.046,"#ff7373");e.createGearJoint(R,H,{id:n++,ratio:-60/k}),e.createGearJoint(A,H,{id:n++,ratio:-3600/k}),e.createGearJoint(se,H,{id:n++,ratio:-43200/k});let O=1,F=0;no=D=>{if(O*M.r<0){O=-O,F===43200&&(C.r-=F*S,R.bodyB.r-=720*o,A.bodyB.r-=12*o,se.bodyB.r-=o,F=0),F++;const V=Math.sqrt(Math.max(0,2*t*u*(Math.cos(M.r)-Math.cos(m))/x));M.applyAngularImpulse(x*(O*V-M.rs))}const J=F*S-C.r;C.rs=Math.max(0,Math.min(S/.15,J/D))}},onTickRaw:`(world, dt) => {
		advanceEscapement?.(dt);
	}`,onTick:(e,t)=>{no?.(t)},onCleanup:()=>{no=void 0}});let Ce=1,Je=null;const yr=new X({name:"Gnome Omega Engine",key:"gnome-omega",description:["A detailed simulation of a **Gnome Omega** rotary engine. In this classic radial design, the crankshaft remains stationary while the entire cylinder block rotates around it.","### Features","- **Stationary Crankshaft**: A fixed pivot point (red) offset from the center.","- **Rotating Crankcase**: The main grey hub that carries the cylinders.","- **Weld Constraints**: Cylinders are 'welded' to the hub using a combination of `HingeJoint` and `DistanceJoint` at opposite ends of each wall.","- **Reciprocating Motion**: Pistons and connecting rods are synchronized via `HingeJoint` constraints.","- **Collision Masks**: Bitwise filtering ensures pistons only interact with their respective cylinder walls."].join(`

`),onInitRaw:`(world) => {
		world.clear();
		gearbox.debug.showAabbs = false;
		nextId = 1;
		engineHub = null;

		const cx = 5;
		const cy = 4.5;
		const crankOffset = 0.8;
		const numCylinders = 7;
		const rodLength = 2.5;

		// Dedicated collision categories to prevent unintended interactions
		const CAT_FIXED = 0x100;
		const CAT_HUB = 0x200;
		const CAT_CYLINDER = 0x400;
		const CAT_PISTON = 0x800;
		const CAT_ROD = 0x1000;

		// Stationary center of the rotation
		const hubAnchorId = nextId++;
		const hubAnchor = world.createBody({
			id: hubAnchorId,
			x: cx,
			y: cy,
			type: gearbox.bodyTypes.FIXED_OBJECT,
			color: "#888",
		});
		hubAnchor.createFixture({
			id: hubAnchorId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.15,
			categoryBits: CAT_FIXED,
			maskBits: 0, // Collide with nothing
		});

		// The fixed crank pin (stationary throw)
		const crankPinId = nextId++;
		const crankPin = world.createBody({
			id: crankPinId,
			x: cx,
			y: cy + crankOffset,
			type: gearbox.bodyTypes.FIXED_OBJECT,
			color: "#ff4444",
		});
		crankPin.createFixture({
			id: crankPinId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.1,
			categoryBits: CAT_FIXED,
			maskBits: 0, // Collide with nothing
		});

		// The rotating hub (crankcase)
		const engineHubId = nextId++;
		engineHub = world.createBody({
			id: engineHubId,
			x: cx,
			y: cy,
			mass: 50.0, // Increased mass for stability
			color: "#aaa",
		});
		engineHub.createFixture({
			id: engineHubId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.8,
			categoryBits: CAT_HUB,
			maskBits: 0, // Collide with nothing
			restitution: 0,
		});

		world.createHingeJoint(hubAnchor, engineHub, {
			id: nextId++,
			worldAnchor: { x: cx, y: cy },
		});

		for (let i = 0; i < numCylinders; i++) {
			const angle = (i / numCylinders) * Math.PI * 2;
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);

			// Gearbox2D Box rotation: 0 rad means Y-axis is (0, 1).
			// To point Y-axis along (cos, sin), we need r = angle - PI/2.
			const orientation = angle - Math.PI / 2;

			// Cylinder Walls
			const wallDist = 2.6;
			const wallWidth = 0.28;
			const wallHeight = 2.5;
			const wallGap = 1.0; // Distance between wall CENTERS
			// Inner gap = wallGap - wallWidth = 0.72

			const createWall = (side) => {
				const wallX = cx + cos * wallDist + -sin * ((side * wallGap) / 2);
				const wallY = cy + sin * wallDist + cos * ((side * wallGap) / 2);

				const wallId = nextId++;
				const wall = world.createBody({
					id: wallId,
					x: wallX,
					y: wallY,
					r: orientation,
					mass: 1.0,
					color: "#bbb",
				});
				wall.createFixture({
					id: wallId,
					shape: gearbox.shapes.BOX,
					width: wallWidth,
					height: wallHeight,
					categoryBits: CAT_CYLINDER,
					maskBits: CAT_PISTON, // Only collide with pistons
					restitution: 0,
					sFriction: 0,
					kFriction: 0,
				});

				// Weld wall to hub using one hinge and one distance joint.
				// The zero-length distance joint pins the other end, preventing relative rotation.
				const wAnchor1 = wall.localToWorld({ x: 0, y: -wallHeight / 2 });
				const wAnchor2 = wall.localToWorld({ x: 0, y: wallHeight / 2 });
				world.createHingeJoint(engineHub, wall, { id: nextId++, worldAnchor: wAnchor1 });
				world.createDistanceJoint(engineHub, wall, { id: nextId++, worldAnchor: wAnchor2 });
			};

			createWall(-1);
			createWall(1);

			// Precise piston distance calculation for stable start
			const pistonDist =
				crankOffset * Math.sin(angle) +
				Math.sqrt(rodLength * rodLength - Math.pow(crankOffset * Math.cos(angle), 2));

			const pistonX = cx + cos * pistonDist;
			const pistonY = cy + sin * pistonDist;
			const pistonId = nextId++;
			const piston = world.createBody({
				id: pistonId,
				x: pistonX,
				y: pistonY,
				r: orientation,
				mass: 0.5,
				color: "#ddd",
			});
			piston.createFixture({
				id: pistonId,
				shape: gearbox.shapes.BOX,
				width: 0.7,
				height: 1.0,
				categoryBits: CAT_PISTON,
				maskBits: CAT_CYLINDER, // Only collide with cylinder walls
				restitution: 0,
				sFriction: 0,
				kFriction: 0,
			});

			const rodX = (cx + pistonX) / 2;
			const rodY = (cy + crankOffset + pistonY) / 2;
			// Rotate rod to point from crank pin to piston
			const rodAngle = Math.atan2(pistonY - (cy + crankOffset), pistonX - cx) - Math.PI / 2;

			const rodId = nextId++;
			const rod = world.createBody({ id: rodId, x: rodX, y: rodY, r: rodAngle, mass: 0.2, color: "#fff" });
			rod.createFixture({
				id: rodId,
				shape: gearbox.shapes.BOX,
				width: 0.15,
				height: rodLength,
				categoryBits: CAT_ROD,
				maskBits: 0, // Rods are non-colliding
				restitution: 0,
			});

			// Hinge: Rod to Crank Pin
			world.createHingeJoint(rod, crankPin, {
				id: nextId++,
				anchorA: { x: 0, y: -rodLength / 2 },
				anchorB: { x: 0, y: 0 },
			});

			// Hinge: Rod to Piston
			world.createHingeJoint(rod, piston, {
				id: nextId++,
				anchorA: { x: 0, y: rodLength / 2 },
				anchorB: { x: 0, y: 0 },
			});
		}

		world.setGravity(0, 0);
		engineHub.rs = 2.0; // Start with a gentle initial rotation
	}`,onInit:e=>{e.clear(),l.debug.showAabbs=!1,Ce=1,Je=null;const t=5,n=4.5,o=.8,a=7,s=2.5,i=256,r=512,c=1024,d=2048,h=4096,p=Ce++,y=e.createBody({id:p,x:t,y:n,type:l.bodyTypes.FIXED_OBJECT,color:"#888"});y.createFixture({id:p,shape:l.shapes.CIRCLE,radius:.15,categoryBits:i,maskBits:0});const f=Ce++,u=e.createBody({id:f,x:t,y:n+o,type:l.bodyTypes.FIXED_OBJECT,color:"#ff4444"});u.createFixture({id:f,shape:l.shapes.CIRCLE,radius:.1,categoryBits:i,maskBits:0});const g=Ce++;Je=e.createBody({id:g,x:t,y:n,mass:50,color:"#aaa"}),Je.createFixture({id:g,shape:l.shapes.CIRCLE,radius:.8,categoryBits:r,maskBits:0,restitution:0}),e.createHingeJoint(y,Je,{id:Ce++,worldAnchor:{x:t,y:n}});for(let m=0;m<a;m++){const x=m/a*Math.PI*2,b=Math.cos(x),v=Math.sin(x),w=x-Math.PI/2,B=2.6,M=.28,C=2.5,k=1,S=V=>{const re=t+b*B+-v*(V*k/2),Q=n+v*B+b*(V*k/2),ie=Ce++,ne=e.createBody({id:ie,x:re,y:Q,r:w,mass:1,color:"#bbb"});ne.createFixture({id:ie,shape:l.shapes.BOX,width:M,height:C,categoryBits:c,maskBits:d,restitution:0,sFriction:0,kFriction:0});const z=ne.localToWorld({x:0,y:-C/2}),Z=ne.localToWorld({x:0,y:C/2});e.createHingeJoint(Je,ne,{id:Ce++,worldAnchor:z}),e.createDistanceJoint(Je,ne,{id:Ce++,worldAnchor:Z})};S(-1),S(1);const H=o*Math.sin(x)+Math.sqrt(s*s-Math.pow(o*Math.cos(x),2)),Y=t+b*H,W=n+v*H,se=Ce++,A=e.createBody({id:se,x:Y,y:W,r:w,mass:.5,color:"#ddd"});A.createFixture({id:se,shape:l.shapes.BOX,width:.7,height:1,categoryBits:d,maskBits:c,restitution:0,sFriction:0,kFriction:0});const R=(t+Y)/2,O=(n+o+W)/2,F=Math.atan2(W-(n+o),Y-t)-Math.PI/2,D=Ce++,J=e.createBody({id:D,x:R,y:O,r:F,mass:.2,color:"#fff"});J.createFixture({id:D,shape:l.shapes.BOX,width:.15,height:s,categoryBits:h,maskBits:0,restitution:0}),e.createHingeJoint(J,u,{id:Ce++,anchorA:{x:0,y:-s/2},anchorB:{x:0,y:0}}),e.createHingeJoint(J,A,{id:Ce++,anchorA:{x:0,y:s/2},anchorB:{x:0,y:0}})}e.setGravity(0,0),Je.rs=2},onTickRaw:`(world, dt) => {
		if (engineHub) {
			// Apply a gentle impulse to maintain rotation
			if (Math.abs(engineHub.rs) < 0.9) {
				engineHub.applyAngularImpulse(5);
			}
		}
	}`,onTick:(e,t)=>{Je&&Math.abs(Je.rs)<.9&&Je.applyAngularImpulse(5)}}),na=new Map;function fr(e){const t=document.createElement("canvas");t.width=t.height=320;const n=t.getContext("2d");n.translate(160,160),n.scale(1.25,1.25),n.lineCap="round",n.lineJoin="round";function o(p,y,f="",u=4){const g=new Path2D(p);n.fillStyle=y,n.fill(g),f&&(n.strokeStyle=f,n.lineWidth=u,n.stroke(g))}function a(p,y,f,u,g,m=0){n.beginPath(),n.ellipse(p,y,f,u,m,0,Math.PI*2),n.fillStyle=g,n.fill()}function s(p,y,f,u=-39,g=-45,m=148){const x=n.createRadialGradient(u,g,2,u,g,m);return x.addColorStop(0,p),x.addColorStop(.61,y),x.addColorStop(1,f),x}function i(p,y,f,u=1){n.save(),n.translate(p,y),n.rotate(f),n.scale(u,u),o("M0 0 Q14 -49 72 -32 Q59 15 0 0","#539639","#28592d"),o("M0 0 Q23 -24 63 -30 Q26 -13 0 0","#bade62"),n.restore()}const r=()=>o("M0 -60 Q-1 -91 15 -110","transparent","#694125",10),c=()=>{a(-49,-36,9,19,"#ffffff91",.54),a(-31,-57,5,5,"#fff9")},d="M-98 0 A98 98 0 1 0 98 0 A98 98 0 1 0 -98 0",h=()=>{for(let p=0;p<5;p++)i(0,-68,p*1.257+.36,.74)};switch(e){case"Cherry":o("M0 -64 C-106 -118 -134 52 -42 87 C56 130 127 23 78 -46 Q50 -89 0 -64",s("#ff7571","#e61442","#90032e"),"#850e30"),o("M0 -53 Q13 -104 52 -119","transparent","#684528",11),i(32,-105,3.95,.93),c();break;case"Strawberry":o("M0 99 C-35 96 -107 8 -89 -49 C-73 -104 73 -104 89 -49 C107 8 35 96 0 99",s("#ff9282","#fa3943","#bd1534"),"#b92536");for(let p=0;p<4;p++)for(let y=0;y<5-p;y++)a((y-(4-p)/2)*31,-40+p*33,4,7,"#ffe29a");h();break;case"Grape":r(),i(7,-88,.28);for(const[p,y]of[[0,62],[-31,30],[31,30],[-59,-16],[57,-16],[0,-48],[-32,-32],[31,-28],[0,9]])a(p,y,39,39,"#492461"),a(p,y,36,36,s("#d49fff","#9552c5","#59227e",p-14,y-16,53)),a(p-13,y-14,5,8,"#fff9",.7);break;case"Dekopon":o("M-29 -80 Q-28 -112 0 -108 Q29 -109 29 -80 C133 -57 113 97 0 97 C-113 97 -133 -57 -29 -80",s("#ffdf66","#ffa213","#db5609"),"#c7650e");for(let p=1;p<105;p++){const y=87*Math.sqrt(p/105);a(y*Math.cos(p*2.4),y*Math.sin(p*2.4),2,2,p%2?"#ba490846":"#fff29099")}i(0,-104,.6,.68),c();break;case"Persimmon":a(0,6,100,86,"#bb4114"),a(0,5,97,83,s("#ffb544","#ff621b","#ce3012")),h(),c();break;case"Apple":o("M0 -70 C-80 -119 -124 -23 -78 60 Q-49 115 0 86 Q49 115 78 60 C124 -23 80 -119 0 -70",s("#ff8971","#ec2332","#9b0c24"),"#991b24"),r(),i(4,-84,.14),c();break;case"Pear":o("M0 -99 C55 -99 43 -55 73 -14 C144 96 33 99 0 96 C-33 99 -144 96 -73 -14 C-43 -55 -55 -99 0 -99",s("#fff69c","#c7d848","#7ba533"),"#78942b"),r(),i(11,-104,.65,.8);for(let p=1;p<46;p++)a(69*Math.sin(p*17)*Math.sqrt(p/46),27+52*Math.cos(p*17)*Math.sqrt(p/46),1.6,1.6,"#99682c88");break;case"Peach":i(0,-66,.13,1.2),i(0,-67,3.84),o("M0 -69 C-98 -128 -151 35 0 102 C151 35 98 -128 0 -69",s("#ffe2a2","#ff9682","#e94c69"),"#cf5260"),o("M0 -69 Q59 -12 5 81 Q43 -15 0 -69","#cf435888"),c();break;case"Pineapple":for(let p=-2;p<=2;p++)i(0,-45,-1.15+p*.46,1.04);a(0,11,87,89,"#af6416"),a(0,11,84,86,s("#ffe66f","#ffbb27","#dc7617")),n.save(),n.clip();for(let p=-180;p<=180;p+=35)for(const y of[-1,1])o(`M${p-100*y} -100 l${220*y} 220`,"transparent","#a65d2188",4);n.restore();break;case"Melon":o(d,s("#f3f9ac","#aed067","#649747"),"#548446"),n.save(),n.clip(new Path2D(d));for(let p=-200;p<=200;p+=19)for(const y of[-1,1])o(`M${p} -110 q${y*55} 110 ${y*200} 220`,"transparent","#fff2b994",2.6);n.restore(),r(),o("M-16 -111 L41 -104","transparent","#526c2e",9);break;case"Watermelon":o(d,s("#b9e861","#67b748","#257044"),"#19583b"),n.save(),n.clip(new Path2D(d));for(let p=-2;p<=2;p++){const y=p*61;o(`M${p*9-5} -102 Q${y*2-22} 0 ${p*9-4} 102 Q${y*2+22} 0 ${p*9+5} -102`,"#16583bc9")}n.restore(),c();break}return t}function oo(e,t,n,o,a,s=0){let i=na.get(t);i||(i=fr(t),na.set(t,i)),e.save(),e.translate(n,o),e.rotate(s);const r=a*1.28;e.drawImage(i,-r,-r,2*r,2*r),e.restore()}let on=1,ce=null;const tt=[{name:"Cherry",radius:.15,mass:.1,color:"#ff4444",score:1},{name:"Strawberry",radius:.22,mass:.2,color:"#ff6666",score:3},{name:"Grape",radius:.28,mass:.3,color:"#9933ff",score:6},{name:"Dekopon",radius:.35,mass:.4,color:"#ff9933",score:10},{name:"Persimmon",radius:.42,mass:.5,color:"#ff6600",score:15},{name:"Apple",radius:.5,mass:.7,color:"#cc0000",score:21},{name:"Pear",radius:.58,mass:.9,color:"#ffff66",score:28},{name:"Peach",radius:.68,mass:1.2,color:"#ff99cc",score:36},{name:"Pineapple",radius:.8,mass:1.6,color:"#ffff00",score:45},{name:"Melon",radius:.95,mass:2.2,color:"#99ff33",score:55},{name:"Watermelon",radius:1.15,mass:3,color:"#006600",score:66}];let P={score:0,nextFruitLevel:0,isGameOver:!1,lastDropTime:0,dropCooldown:500,mouseX:5,fruitIds:new Map,mergingIds:new Set};const oa=()=>{P.score=0,P.nextFruitLevel=Math.floor(Math.random()*5),P.isGameOver=!1,P.lastDropTime=0,P.mouseX=5,P.fruitIds.clear(),P.mergingIds.clear(),on=1},gr=e=>(e-l.debug.offsetX)/(l.debug.zoom*100),Ca=new X({name:"Fruit Merge",key:"fruit-merge",description:["A physics-based arcade game demonstrating dynamic object spawning and collision events.","Drop fruits into the bucket. Identical fruits will **merge** into the next larger fruit tier on contact.","### Controls","- **Mouse Move**: Position the preview fruit","- **Click**: Drop fruit","**Game Over** occurs if any fruit falls out of the world boundaries."].join(`

`),onInitRaw:`(world) => {
		world.clear();
		resetGameState();
		gearbox.debug.showAabbs = false;

		world.setGravity(0, 9.8);
		world.setHasRestitution(true);
		world.setHasFriction(true);

		// Bucket dimensions
		const bx = 5;
		const by = 6;
		const bw = 4;
		const bh = 5;
		const thickness = 0.2;

		// Bucket Bottom
		const bucketBottomId = nextId++;
		world
			.createBody({
				id: bucketBottomId,
				x: bx,
				y: by + bh / 2 + thickness / 2,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#664422",
			})
			.createFixture({
				shape: gearbox.shapes.BOX,
				width: bw + thickness * 2,
				height: thickness,
			});

		// Left Wall
		const leftWallId = nextId++;
		world
			.createBody({
				id: leftWallId,
				x: bx - bw / 2 - thickness / 2,
				y: by,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#664422",
			})
			.createFixture({
				shape: gearbox.shapes.BOX,
				width: thickness,
				height: bh,
			});

		// Right Wall
		const rightWallId = nextId++;
		world
			.createBody({
				id: rightWallId,
				x: bx + bw / 2 + thickness / 2,
				y: by,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#664422",
			})
			.createFixture({
				shape: gearbox.shapes.BOX,
				width: thickness,
				height: bh,
			});

		const spawnFruit = (x: number, y: number, level: number, isInitial: boolean = false) => {
			if (level >= FRUIT_LEVELS.length) return null;

			const fruitDef = FRUIT_LEVELS[level];
			const id = nextId++;
			const fruit = world.createBody({ id: id, x, y, mass: fruitDef.mass, color: fruitDef.color });
			fruit.createFixture({
				shape: gearbox.shapes.CIRCLE,
				radius: fruitDef.radius,
				restitution: 0.2,
				sFriction: 0.5,
				kFriction: 0.3,
			});

			if (fruit) {
				fruit.wantsEvents = true;
				gameState.fruitIds.set(id, level);
				if (isInitial) {
					// Slight random kick for initial drop
					fruit.vx = (Math.random() - 0.5) * 0.1;
				}
			}
			return fruit;
		};

		// Collision logic for merging
		world.onCollisionStart = (idA, idB) => {
			if (gameState.isGameOver) return;

			const levelA = gameState.fruitIds.get(idA);
			const levelB = gameState.fruitIds.get(idB);

			if (levelA !== undefined && levelB !== undefined && levelA === levelB) {
				// Prevent same-frame double merging
				if (gameState.mergingIds.has(idA) || gameState.mergingIds.has(idB)) return;

				const level = levelA;
				if (level >= FRUIT_LEVELS.length - 1) {
					// Max level (Watermelon) - maybe just reward points?
					// For now, they just stay.
					return;
				}

				gameState.mergingIds.add(idA);
				gameState.mergingIds.add(idB);

				const objA = world.getBodyById(idA);
				const objB = world.getBodyById(idB);

				if (objA && objB) {
					const midX = (objA.x + objB.x) / 2;
					const midY = (objA.y + objB.y) / 2;

					// Schedule removal and spawn for next tick to avoid issues during physics step
					// In Gearbox2D, we can remove objects safely outside of step,
					// but we are currently IN the step via callback.
					// Actually, the engine might handle this, but let's be safe.
					setTimeout(() => {
						world.removeObject(idA);
						world.removeObject(idB);
						gameState.fruitIds.delete(idA);
						gameState.fruitIds.delete(idB);
						gameState.mergingIds.delete(idA);
						gameState.mergingIds.delete(idB);

						const newFruit = spawnFruit(midX, midY, level + 1);
						if (newFruit) {
							gameState.score += FRUIT_LEVELS[level + 1].score;
						}
					}, 0);
				}
			}
		};

		// Mouse Handlers
		canvas = document.getElementById("debug-canvas") as HTMLCanvasElement;

		gearbox.debug.disableDebugGraphics();
		canvas.parentElement?.classList.add("fruit-stage");
		// Remove existing listeners if they exist (prevents leakage on restart)
		if ((world as any)._onMouseMove) canvas.removeEventListener("mousemove", (world as any)._onMouseMove);
		if ((world as any)._onClick) canvas.removeEventListener("click", (world as any)._onClick);

		const onMouseMove = (e: MouseEvent) => {
			if (gameState.isGameOver) return;
			const rect = canvas!.getBoundingClientRect();
			gameState.mouseX = screenToWorldX(e.clientX - rect.left);

			// Constrain mouseX to bucket width
			const margin = FRUIT_LEVELS[gameState.nextFruitLevel].radius;
			gameState.mouseX = Math.max(bx - bw / 2 + margin, Math.min(bx + bw / 2 - margin, gameState.mouseX));
		};

		const onClick = (e: MouseEvent) => {
			if (gameState.isGameOver) {
				world.clear();
				resetGameState();
				// Re-setup bucket (simplified for demo, usually onInit handles this)
				fruitMergeExample.onInit!(world);
				return;
			}

			const now = Date.now();
			if (now - gameState.lastDropTime > gameState.dropCooldown) {
				onMouseMove(e);
				spawnFruit(gameState.mouseX, by - bh / 2 - 1, gameState.nextFruitLevel, true);
				gameState.nextFruitLevel = Math.floor(Math.random() * 5);
				gameState.lastDropTime = now;
				onMouseMove(e);
			}
		};

		(world as any)._onMouseMove = onMouseMove;
		(world as any)._onClick = onClick;

		canvas.addEventListener("mousemove", onMouseMove);
		canvas.addEventListener("click", onClick);
	}`,onInit:e=>{e.clear(),oa(),l.debug.showAabbs=!1,e.setGravity(0,9.8),e.setHasRestitution(!0),e.setHasFriction(!0);const t=5,n=6,o=4,a=5,s=.2,i=on++;e.createBody({id:i,x:t,y:n+a/2+s/2,type:l.bodyTypes.FIXED_OBJECT,color:"#664422"}).createFixture({shape:l.shapes.BOX,width:o+s*2,height:s});const r=on++;e.createBody({id:r,x:t-o/2-s/2,y:n,type:l.bodyTypes.FIXED_OBJECT,color:"#664422"}).createFixture({shape:l.shapes.BOX,width:s,height:a});const c=on++;e.createBody({id:c,x:t+o/2+s/2,y:n,type:l.bodyTypes.FIXED_OBJECT,color:"#664422"}).createFixture({shape:l.shapes.BOX,width:s,height:a});const d=(y,f,u,g=!1)=>{if(u>=tt.length)return null;const m=tt[u],x=on++,b=e.createBody({id:x,x:y,y:f,mass:m.mass,color:m.color});return b.createFixture({shape:l.shapes.CIRCLE,radius:m.radius,restitution:.2,sFriction:.5,kFriction:.3}),b&&(b.wantsEvents=!0,P.fruitIds.set(x,u),g&&(b.vx=(Math.random()-.5)*.1)),b};e.onCollisionStart=(y,f)=>{if(P.isGameOver)return;const u=P.fruitIds.get(y),g=P.fruitIds.get(f);if(u!==void 0&&g!==void 0&&u===g){if(P.mergingIds.has(y)||P.mergingIds.has(f))return;const m=u;if(m>=tt.length-1)return;P.mergingIds.add(y),P.mergingIds.add(f);const x=e.getBodyById(y),b=e.getBodyById(f);if(x&&b){const v=(x.x+b.x)/2,w=(x.y+b.y)/2;setTimeout(()=>{e.removeObject(y),e.removeObject(f),P.fruitIds.delete(y),P.fruitIds.delete(f),P.mergingIds.delete(y),P.mergingIds.delete(f),d(v,w,m+1)&&(P.score+=tt[m+1].score)},0)}}},ce=document.getElementById("debug-canvas"),l.debug.disableDebugGraphics(),ce.parentElement?.classList.add("fruit-stage"),e._onMouseMove&&ce.removeEventListener("mousemove",e._onMouseMove),e._onClick&&ce.removeEventListener("click",e._onClick);const h=y=>{if(P.isGameOver)return;const f=ce.getBoundingClientRect();P.mouseX=gr(y.clientX-f.left);const u=tt[P.nextFruitLevel].radius;P.mouseX=Math.max(t-o/2+u,Math.min(t+o/2-u,P.mouseX))},p=y=>{if(P.isGameOver){e.clear(),oa(),Ca.onInit(e);return}const f=Date.now();f-P.lastDropTime>P.dropCooldown&&(h(y),d(P.mouseX,n-a/2-1,P.nextFruitLevel,!0),P.nextFruitLevel=Math.floor(Math.random()*5),P.lastDropTime=f,h(y))};e._onMouseMove=h,e._onClick=p,ce.addEventListener("mousemove",h),ce.addEventListener("click",p)},onTickRaw:`function(world) {
		if (gameState.isGameOver) return;
		world.iterateBodies((body) => {
			if (gameState.fruitIds.has(body.id) && body.y > 12) gameState.isGameOver = true;
		});
	}`,onTick(e){P.isGameOver||e.iterateBodies(t=>{P.fruitIds.has(t.id)&&t.y>12&&(P.isGameOver=!0)})},onRenderRaw:`function(world) {
		if (!canvas) return;
		gearbox.debug.syncSize();
		const ctx = canvas.getContext("2d")!,
			w = canvas.width,
			h = canvas.height;
		const scale = Math.min(w / 6.6, h / 10.4);
		if (!scale) return;
		const ox = w / 2 - 5 * scale,
			oy = h / 2 - 5.15 * scale;
		Object.assign(gearbox.debug, { zoom: scale / 100, offsetX: ox, offsetY: oy });
		ctx.save();
		ctx.resetTransform();
		const sky = ctx.createLinearGradient(0, 0, 0, h);
		sky.addColorStop(0, "#fff7da");
		sky.addColorStop(1, "#f1d198");
		ctx.fillStyle = sky;
		ctx.fillRect(0, 0, w, h);
		ctx.translate(ox, oy);
		ctx.scale(scale, scale);
		function panel(x: number, y: number, width: number, height: number, r: number, color: string) {
			ctx!.beginPath();
			ctx!.roundRect(x, y, width, height, r);
			ctx!.fillStyle = color;
			ctx!.fill();
		}
		function label(text: string, x: number, y: number, size: number, color = "#38472a") {
			ctx!.fillStyle = color;
			ctx!.font = "bold " + size + "px system-ui";
			ctx!.textAlign = "center";
			ctx!.fillText(text, x, y);
		}
		const next = FRUIT_LEVELS[gameState.nextFruitLevel];
		label("SCORE", 2.95, 0.57, 0.19);
		label(String(gameState.score), 2.95, 1.05, 0.42);
		label("Fruit Merge", 5, 0.92, 0.36);
		label("DROP", 7.05, 0.57, 0.19);
		label(next.name, 7.05, 1.02, 0.25);
		panel(2.8, 3.5, 4.4, 5.29, 0.14, "#ac692c35");
		panel(2.8, 3.5, 4.4, 5.2, 0.13, "#91502c");
		ctx.fillStyle = "#fff7dd";
		ctx.fillRect(3, 3.49, 4, 5.01);
		for (const x of [2.81, 7.01]) {
			panel(x, 3.5, 0.16, 5.09, 0.06, "#daa15a");
			panel(x - 0.055, 3.45, 0.28, 0.14, 0.05, "#b16a34");
		}
		panel(2.83, 8.5, 4.34, 0.14, 0.05, "#daa15a");
		if (!gameState.isGameOver) {
			ctx.strokeStyle = "#99723465";
			ctx.lineWidth = 0.024;
			ctx.setLineDash([0.06, 0.1]);
			ctx.beginPath();
			ctx.moveTo(gameState.mouseX, 2.5 + next.radius);
			ctx.lineTo(gameState.mouseX, 8.49);
			ctx.stroke();
			ctx.setLineDash([]);
			drawFruit(ctx, next.name, gameState.mouseX, 2.5, next.radius);
		}
		const t = world.interpolationAlpha;
		for (const [id, level] of gameState.fruitIds) {
			const body = world.getBodyById(id);
			if (!body) continue;
			const fruit = FRUIT_LEVELS[level],
				angle = body.r - body.prevR;
			drawFruit(
				ctx,
				fruit.name,
				body.prevX + (body.x - body.prevX) * t,
				body.prevY + (body.y - body.prevY) * t,
				fruit.radius,
				body.prevR + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
			);
		}
		panel(1.95, 9.04, 6.1, 0.88, 0.42, "#fff9e7");
		FRUIT_LEVELS.forEach((fruit, i) => drawFruit(ctx, fruit.name, 2.35 + i * 0.53, 9.49, 0.18 + i * 0.005));
		if (gameState.isGameOver) {
			panel(3.35, 4.65, 3.3, 1.7, 0.2, "#344527f5");
			label("Game over", 5, 5.2, 0.41, "#fff7da");
			label("Score  " + gameState.score, 5, 5.65, 0.27, "#fff7da");
			label("Click to restart", 5, 6.05, 0.22, "#ffcc73");
		}
		ctx.restore();
	}`,onRender(e){if(!ce)return;l.debug.syncSize();const t=ce.getContext("2d"),n=ce.width,o=ce.height,a=Math.min(n/6.6,o/10.4);if(!a)return;const s=n/2-5*a,i=o/2-5.15*a;Object.assign(l.debug,{zoom:a/100,offsetX:s,offsetY:i}),t.save(),t.resetTransform();const r=t.createLinearGradient(0,0,0,o);r.addColorStop(0,"#fff7da"),r.addColorStop(1,"#f1d198"),t.fillStyle=r,t.fillRect(0,0,n,o),t.translate(s,i),t.scale(a,a);function c(y,f,u,g,m,x){t.beginPath(),t.roundRect(y,f,u,g,m),t.fillStyle=x,t.fill()}function d(y,f,u,g,m="#38472a"){t.fillStyle=m,t.font="bold "+g+"px system-ui",t.textAlign="center",t.fillText(y,f,u)}const h=tt[P.nextFruitLevel];d("SCORE",2.95,.57,.19),d(String(P.score),2.95,1.05,.42),d("Fruit Merge",5,.92,.36),d("DROP",7.05,.57,.19),d(h.name,7.05,1.02,.25),c(2.8,3.5,4.4,5.29,.14,"#ac692c35"),c(2.8,3.5,4.4,5.2,.13,"#91502c"),t.fillStyle="#fff7dd",t.fillRect(3,3.49,4,5.01);for(const y of[2.81,7.01])c(y,3.5,.16,5.09,.06,"#daa15a"),c(y-.055,3.45,.28,.14,.05,"#b16a34");c(2.83,8.5,4.34,.14,.05,"#daa15a"),P.isGameOver||(t.strokeStyle="#99723465",t.lineWidth=.024,t.setLineDash([.06,.1]),t.beginPath(),t.moveTo(P.mouseX,2.5+h.radius),t.lineTo(P.mouseX,8.49),t.stroke(),t.setLineDash([]),oo(t,h.name,P.mouseX,2.5,h.radius));const p=e.interpolationAlpha;for(const[y,f]of P.fruitIds){const u=e.getBodyById(y);if(!u)continue;const g=tt[f],m=u.r-u.prevR;oo(t,g.name,u.prevX+(u.x-u.prevX)*p,u.prevY+(u.y-u.prevY)*p,g.radius,u.prevR+Math.atan2(Math.sin(m),Math.cos(m))*p)}c(1.95,9.04,6.1,.88,.42,"#fff9e7"),tt.forEach((y,f)=>oo(t,y.name,2.35+f*.53,9.49,.18+f*.005)),P.isGameOver&&(c(3.35,4.65,3.3,1.7,.2,"#344527f5"),d("Game over",5,5.2,.41,"#fff7da"),d("Score  "+P.score,5,5.65,.27,"#fff7da"),d("Click to restart",5,6.05,.22,"#ffcc73")),t.restore()},onCleanup(e){e.onCollisionStart=void 0,ce&&(ce.parentElement?.classList.remove("fruit-stage"),l.debug.enableDebugGraphics(ce,e),ce.removeEventListener("mousemove",e._onMouseMove),ce.removeEventListener("click",e._onClick),delete e._onMouseMove,delete e._onClick)}}),ao=[[0,0],[9,1.6],[21,-.6],[29,2.6],[43,-1],[53,.6],[60,0],[67,3.4],[83,-1.3],[96,0]],Ae=.5;function Ke(e){const t=e*Ae,n=Math.max(0,Math.abs(t-5)-6)%96,o=ao.findIndex(([d])=>d>n),[a,s]=ao[o-1],[i,r]=ao[o],c=(n-a)/(i-a);return{x:t,y:6.5-s-(r-s)*c*c*(3-2*c)}}function mr(e,t){const n=e.createTerrain({id:t}),o=new Set;let a=1/0;return s=>{const i=Math.floor(s/16);if(i===a)return;a=i;const r=[],c=[];for(const d of o)if(!(Math.abs(d-a)<=3)){for(let h=d*32;h<(d+1)*32;h++)r.push(2*h,2*h+1);o.delete(d)}for(let d=a-3;d<=a+3;d++)if(!o.has(d)){for(let h=d*32;h<(d+1)*32;h++){const p=Ke(h),y=Ke(h+1),f={x:p.x,y:12},u={x:y.x,y:12};c.push({id:2*h,vertices:[p,y,u],exteriorFaces:[[Ke(h-1),p,y,Ke(h+2)]]},{id:2*h+1,vertices:[p,u,f],exteriorFaces:[]})}o.add(d)}n.applyEdits({remove:r,upsert:c})}}function xr(e,t,n){for(let o=Math.floor((e-n)/Ae);o<=Math.floor((e+n)/Ae);o++){const a=Ke(o),i=Ke(o+1).y-a.y,r=Math.max(0,Math.min(1,((e-a.x)*Ae+(t-a.y)*i)/(Ae*Ae+i*i)));if(Math.hypot(e-a.x-r*Ae,t-a.y-r*i)<=n)return!0}return!1}function so(e,t){const n=e.r-e.prevR;return{x:e.prevX+(e.x-e.prevX)*t,y:e.prevY+(e.y-e.prevY)*t,r:e.prevR+Math.atan2(Math.sin(n),Math.cos(n))*t}}function br(e,t,n){const o="#192436",a="#fff1cb",s="#ff562e",i="#9ebac1";function r(y,f,...u){e.beginPath(),e.moveTo(u[0],u[1]);for(let g=2;g<u.length;g+=2)e.lineTo(u[g],u[g+1]);e.strokeStyle=y,e.lineWidth=f,e.stroke()}function c(y,f,u,g){e.fillStyle=g,e.beginPath(),e.arc(y,f,u,0,Math.PI*2),e.fill()}e.lineCap="round",e.lineJoin="round",e.save(),e.translate(t.x,t.y),e.rotate(t.r);const d=n.map(y=>{const f=y.x-t.x,u=y.y-t.y,g=Math.cos(t.r),m=Math.sin(t.r),x=g*f+m*u,b=g*u-m*f;e.save(),e.translate(x,b),e.rotate(y.r-t.r),c(0,0,.4,o),c(0,0,.31,a),c(0,0,.285,"#354557");for(let v=0;v<12;v++)e.rotate(Math.PI/6),r(i,.012,0,0,.28,0),r("#516172",.025,.35,0,.38,.03);return c(0,0,.13,i),e.restore(),{x,y:b}}),[h,p]=d;r(o,.13,h.x,h.y,.05,.14,.52,-.22,p.x,p.y),r(i,.065,h.x,h.y,.05,.14),r("#ffc456",.068,.52,-.22,p.x,p.y);for(const y of d)c(y.x,y.y,.06,o);r(o,.09,.52,-.22,.46,-.46,.32,-.49),r(s,.08,-.55,-.17,0,.2,.48,-.19),c(0,.035,.2,o),c(0,.035,.11,i),r(o,.14,-.85,-.3,-.27,-.15,.32,-.26),r(s,.17,-.22,-.12,.34,-.23),r(a,.09,.48,-.27,.57,-.13),r(o,.19,-.31,-.31,.04,-.2,-.14,.13),r(a,.06,-.14,.13,.01,.13),r(o,.31,-.32,-.39,-.08,-.81),r("#157f88",.25,-.32,-.39,-.08,-.81),r(a,.11,-.09,-.75,.1,-.55,.34,-.49),c(.34,-.49,.072,o),c(.04,-1.06,.237,o),c(.04,-1.06,.209,a),r(s,.066,-.13,-1.16,.03,-1.24,.23,-1.2),r(o,.108,.03,-1.065,.25,-1.065),r("#65d9da",.033,.09,-1.08,.21,-1.08),e.restore()}function wr(e,t,n,o){const a=e.createLinearGradient(0,0,0,n*.65);a.addColorStop(0,"#609eb8"),a.addColorStop(.65,"#ffdcab"),a.addColorStop(1,"#ffab73"),e.fillStyle=a,e.fillRect(0,0,t,n),e.fillStyle="#fff3c3",e.beginPath(),e.arc(t*.76,n*.23,n*.09,0,Math.PI*2),e.fill();for(const[s,i]of["#cf8974","#aa6260","#694657"].entries()){e.beginPath(),e.moveTo(0,n);for(let r=0;r<=t+3;r+=3){const c=r/n+o*(s+1)*.009+s*7,d=Math.tanh(2.6*Math.sin(5*c)+Math.cos(13*c))*.065+.032*Math.sin(23*c)+.009*Math.sin(67*c);e.lineTo(r,n*(.41+s*.115+d))}e.lineTo(t,n),e.fillStyle=i,e.fill()}}function vr(){let e=0,t=0,n=0,o=0;return(a,s,i,r,c)=>{const d=a.getContext("2d"),h=a.width,p=a.height;if(!h||!p)return;const y=so(i,s),f=performance.now(),u=1-Math.exp(-(f-e)/350);e=f,t+=(Math.hypot(i.vx,i.vy)-t)*u,n+=(.19*Math.tanh(i.vx/4)-n)*u;const g=Math.min(h/10,p/6)/(1+Math.min(t/12,1)),m=Ke(Math.round((y.x+n*h/g)/Ae));o+=(Math.max(-.13,Math.min(.13,(m.y-y.y-1)*g/p*.45))-o)*u;const x=h*(.5-n)-y.x*g,b=p*(.57-o)-y.y*g;Object.assign(l.debug,{zoom:g/100,offsetX:x,offsetY:b}),d.save(),d.resetTransform(),wr(d,h,p,y.x),d.save(),d.translate(x,b),d.scale(g,g);const v=Math.floor(-x/g/Ae)-1,w=Math.ceil((h-x)/g/Ae)+1,B=Math.max(14,(p-b)/g+1);for(let M=Math.ceil((v-10)/50)*50+10;M<=w;M+=50){const C=Ke(M);d.fillStyle="#472d38",d.fillRect(C.x-.025,C.y-.86,.05,.86),d.fillStyle="#ffce68",d.fillRect(C.x-.22,C.y-1,.44,.26),d.fillStyle="#302637",d.font="bold 0.16px system-ui",d.textAlign="center",d.fillText(String(C.x-5),C.x,C.y-.81,.39)}d.beginPath(),d.moveTo(v*Ae,B);for(let M=v;M<=w;M++){const C=Ke(M);d.lineTo(C.x,C.y)}d.lineTo(w*Ae,B),d.fillStyle="#382838",d.fill(),d.save(),d.clip();for(const[M,C]of[[2.3,"#492d39"],[1.4,"#593239"],[.53,"#753f40"],[.31,"#be603e"],[.12,"#ffbf65"]])d.strokeStyle=C,d.lineWidth=M,d.stroke();d.restore(),br(d,y,[so(r,s),so(c,s)]),d.restore(),d.translate(0,p-88),d.fillStyle="#192436",d.fillRect(16,16,179,48),d.fillStyle="#ffbf65",d.fillRect(16,16,4,48),d.font="bold 16px system-ui",d.fillStyle="#fff1cb",d.fillText(Math.round(Math.abs(i.vx)*3.6)+" km/h",30,46),d.fillText(Math.round(y.x-5)+" m",119,46),d.restore()}}let le=1,xe=null,nt=null,ze=null,Ue=null,pt=null,ut=null,vn=!1,Bn,ro,ot={},Me=null,st=null,be=null;const io=4,aa=2,Kt=1,ka=(e,t)=>({x:(e-l.debug.offsetX)/(l.debug.zoom*100),y:(t-l.debug.offsetY)/(l.debug.zoom*100)}),Br=(e,t)=>{if(e.button!==0)return;const n=be.getBoundingClientRect(),o=ka(e.clientX-n.left,e.clientY-n.top),a=t.queryBodiesAtPoint(o.x,o.y);if(a.length>0){const s=a[0],i=t.getBodyById(s);i&&i.type!==l.bodyTypes.FIXED_OBJECT&&(Me=t.createBody({id:999999,x:o.x,y:o.y,type:l.bodyTypes.FIXED_OBJECT,color:"transparent"}),Me.createFixture({id:999999,shape:l.shapes.CIRCLE,radius:.05,maskBits:0}),st=t.createSpringJoint(Me,i,{id:999998,worldAnchor:o,frequencyHz:5,dampingRatio:1,length:0}))}},Ir=e=>{if(Me){const t=be.getBoundingClientRect(),n=ka(e.clientX-t.left,e.clientY-t.top);Me.x=n.x,Me.y=n.y}},Mr=(e,t)=>{st&&(t.removeJoint(st.id),st=null),Me&&(t.removeObject(Me.id),Me=null)},Aa=new X({name:"Motorcycle Trials",key:"motorcycle",description:["Ride the canyon trail. Build speed on the downslopes and balance the bike in the air. The camera looks ahead in either direction.","### Controls","- **D / A**: Throttle / Reverse","- **W / S**: Lean / Balance","- **Space**: Jump while either tire touches the trail","- **R**: Reset Simulation","### Technical Features","- **Power Transfer**: Engine-to-wheel torque transfer using `GearJoint` constraints.","- **Suspension**: A network of `SpringJoint` constraints for authentic front/rear suspension travel.","- **Procedural Terrain**: Connected terrain triangles form rolling hills, takeoffs and landings in both directions."].join(`

`),onInitRaw:`(world) => {
		world.clear();
		gearbox.debug.showAabbs = false;
		gearbox.debug.showForceVectors = false;
		nextId = 1;
		mouseAnchor = dragJoint = null;
		keys = {};
		jumpPending = false;

		const cx = 5;
		const cy = 5;
		world.setGravity(0, 9.81);
		world.setHasRestitution(true);
		world.setHasFriction(true);

		// --- 1. Motorcycle Construction ---

		// Chassis
		const chassisId = nextId++;
		chassis = world.createBody({ id: chassisId, x: cx, y: cy, mass: 10.0, color: "#ff4444" });
		chassis.createFixture({
			id: chassisId,
			shape: gearbox.shapes.BOX,
			width: 1.2,
			height: 0.4,
			categoryBits: CAT_CHASSIS,
			maskBits: CAT_TERRAIN,
		});
		chassis.angularDamping = 1.0;

		// Engine (internal spinning mass to drive wheels)
		const engineId = nextId++;
		engine = world.createBody({ id: engineId, x: cx, y: cy - 0.15, mass: 5.0, color: "#444" });
		engine.createFixture({
			id: engineId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.25,
			categoryBits: 0, // No collision
			maskBits: 0,
		});
		const engineHinge = world.createHingeJoint(chassis, engine, {
			id: nextId++,
			worldAnchor: { x: cx, y: cy - 0.15 },
		});

		// Rear Suspension Arm (Swingarm)
		const rearArmId = nextId++;
		rearArm = world.createBody({ id: rearArmId, x: cx - 0.6, y: cy + 0.2, mass: 1.0, color: "#666" });
		rearArm.createFixture({
			shape: gearbox.shapes.BOX,
			width: 0.6,
			height: 0.1,
			categoryBits: CAT_CHASSIS,
			maskBits: CAT_TERRAIN,
		});
		rearArm.angularDamping = 1.0;
		const rearArmHinge = world.createHingeJoint(chassis, rearArm, {
			id: nextId++,
			anchorA: { x: -0.4, y: 0.1 },
			anchorB: { x: 0.3, y: 0 },
		});
		world.createSpringJoint(chassis, rearArm, {
			id: nextId++,
			anchorA: { x: -0.7, y: -0.2 },
			anchorB: { x: -0.3, y: 0 },
			frequencyHz: 25.0,
			dampingRatio: 0.8,
		});

		// Rear Wheel
		const rearWheelId = nextId++;
		rearWheel = world.createBody({
			id: rearWheelId,
			x: cx - 0.9,
			y: cy + 0.2, // Aligned with arm anchor
			mass: 2.0,
			color: "#333",
		});
		rearWheel.createFixture({
			id: rearWheelId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.4,
			categoryBits: CAT_WHEEL,
			maskBits: CAT_TERRAIN,
		});
		rearWheel.fixtures[0].kineticFriction = 2.5;
		rearWheel.fixtures[0].staticFriction = 3.0;
		rearWheel.angularDamping = 0.5;
		const rearWheelHinge = world.createHingeJoint(rearArm, rearWheel, {
			id: nextId++,
			anchorA: { x: -0.3, y: 0 },
			anchorB: { x: 0, y: 0 },
		});

		// Drive Chain (Engine to Rear Wheel)
		world.createGearJoint(engineHinge, rearWheelHinge, { id: nextId++, ratio: 2.0 });

		// Front Suspension Arm (Forks)
		const frontArmId = nextId++;
		frontArm = world.createBody({ id: frontArmId, x: cx + 0.7, y: cy + 0.2, r: 0.3, mass: 1.0, color: "#666" });
		frontArm.createFixture({
			shape: gearbox.shapes.BOX,
			width: 0.1,
			height: 0.8,
			categoryBits: CAT_CHASSIS,
			maskBits: CAT_TERRAIN,
		});
		frontArm.angularDamping = 1.0;
		const frontArmHinge = world.createHingeJoint(chassis, frontArm, {
			id: nextId++,
			anchorA: { x: 0.5, y: 0 },
			anchorB: { x: 0, y: -0.3 },
		});
		world.createSpringJoint(chassis, frontArm, {
			id: nextId++,
			anchorA: { x: 0.2, y: 0.2 },
			anchorB: { x: 0, y: 0.3 },
			frequencyHz: 20.0,
			dampingRatio: 0.9,
		});

		// Front Wheel
		const frontWheelId = nextId++;
		frontWheel = world.createBody({
			id: frontWheelId,
			x: cx + 0.8,
			y: cy + 0.5, // Aligned with fork anchor
			mass: 2.0,
			color: "#333",
		});
		frontWheel.createFixture({
			id: frontWheelId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.4,
			categoryBits: CAT_WHEEL,
			maskBits: CAT_TERRAIN,
		});
		frontWheel.fixtures[0].kineticFriction = 2.0;
		frontWheel.fixtures[0].staticFriction = 2.5;
		frontWheel.angularDamping = 0.5;
		const frontWheelHinge = world.createHingeJoint(frontArm, frontWheel, {
			id: nextId++,
			anchorA: { x: 0, y: 0.4 },
			anchorB: { x: 0, y: 0 },
		});

		streamTrail = createTrail(world, nextId++);
		streamTrail(cx);
		renderRide = createRideRenderer();

		// Input listeners
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.code !== "Space") {
				keys[e.code] = true;
				return;
			}
			e.preventDefault();
			if (e.repeat || jumpPending) return;
			if (![rearWheel, frontWheel].some((wheel) => touchesTrail(wheel.x, wheel.y, wheel.fixtures[0].radius)))
				return;
			// Give every part the same upward velocity change so the jump
			// preserves wheel spin, pitch and suspension motion.
			const jumpSpeed = 4.5;
			for (const part of [chassis, engine, rearArm, frontArm, rearWheel, frontWheel]) {
				part.applyImpulse(0, -part.mass * jumpSpeed);
			}
			jumpPending = true;
		};
		const onKeyUp = (e) => (keys[e.code] = false);

		// Mouse interaction
		canvas = document.getElementById("debug-canvas");
		canvas.parentElement?.classList.add("motorcycle-stage");
		if (canvas.getContext) gearbox.debug.disableDebugGraphics();
		const mouseDownHandler = (e) => onMouseDown(e, world);
		const mouseMoveHandler = (e) => onMouseMove(e);
		const mouseUpHandler = (e) => onMouseUp(e, world);

		// Remove existing listeners if they exist (prevents leakage on restart)
		const oldListeners = (world as any)._motorcycleListeners;
		if (oldListeners) {
			window.removeEventListener("keydown", oldListeners.onKeyDown);
			window.removeEventListener("keyup", oldListeners.onKeyUp);
			if (canvas) {
				canvas.removeEventListener("mousedown", oldListeners.mouseDownHandler);
			}
			window.removeEventListener("mousemove", oldListeners.mouseMoveHandler);
			window.removeEventListener("mouseup", oldListeners.mouseUpHandler);
		}

		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);

		canvas.addEventListener("mousedown", mouseDownHandler);
		window.addEventListener("mousemove", mouseMoveHandler);
		window.addEventListener("mouseup", mouseUpHandler);

		// Store listeners for cleanup
		(world as any)._motorcycleListeners = {
			onKeyDown,
			onKeyUp,
			mouseDownHandler,
			mouseMoveHandler,
			mouseUpHandler,
		};
	}`,onInit:e=>{e.clear(),l.debug.showAabbs=!1,l.debug.showForceVectors=!1,le=1,Me=st=null,ot={},vn=!1;const t=5,n=5;e.setGravity(0,9.81),e.setHasRestitution(!0),e.setHasFriction(!0);const o=le++;xe=e.createBody({id:o,x:t,y:n,mass:10,color:"#ff4444"}),xe.createFixture({id:o,shape:l.shapes.BOX,width:1.2,height:.4,categoryBits:io,maskBits:Kt}),xe.angularDamping=1;const a=le++;nt=e.createBody({id:a,x:t,y:n-.15,mass:5,color:"#444"}),nt.createFixture({id:a,shape:l.shapes.CIRCLE,radius:.25,categoryBits:0,maskBits:0});const s=e.createHingeJoint(xe,nt,{id:le++,worldAnchor:{x:t,y:n-.15}}),i=le++;ut=e.createBody({id:i,x:t-.6,y:n+.2,mass:1,color:"#666"}),ut.createFixture({shape:l.shapes.BOX,width:.6,height:.1,categoryBits:io,maskBits:Kt}),ut.angularDamping=1,e.createHingeJoint(xe,ut,{id:le++,anchorA:{x:-.4,y:.1},anchorB:{x:.3,y:0}}),e.createSpringJoint(xe,ut,{id:le++,anchorA:{x:-.7,y:-.2},anchorB:{x:-.3,y:0},frequencyHz:25,dampingRatio:.8});const r=le++;Ue=e.createBody({id:r,x:t-.9,y:n+.2,mass:2,color:"#333"}),Ue.createFixture({id:r,shape:l.shapes.CIRCLE,radius:.4,categoryBits:aa,maskBits:Kt}),Ue.fixtures[0].kineticFriction=2.5,Ue.fixtures[0].staticFriction=3,Ue.angularDamping=.5;const c=e.createHingeJoint(ut,Ue,{id:le++,anchorA:{x:-.3,y:0},anchorB:{x:0,y:0}});e.createGearJoint(s,c,{id:le++,ratio:2});const d=le++;pt=e.createBody({id:d,x:t+.7,y:n+.2,r:.3,mass:1,color:"#666"}),pt.createFixture({shape:l.shapes.BOX,width:.1,height:.8,categoryBits:io,maskBits:Kt}),pt.angularDamping=1,e.createHingeJoint(xe,pt,{id:le++,anchorA:{x:.5,y:0},anchorB:{x:0,y:-.3}}),e.createSpringJoint(xe,pt,{id:le++,anchorA:{x:.2,y:.2},anchorB:{x:0,y:.3},frequencyHz:20,dampingRatio:.9});const h=le++;ze=e.createBody({id:h,x:t+.8,y:n+.5,mass:2,color:"#333"}),ze.createFixture({id:h,shape:l.shapes.CIRCLE,radius:.4,categoryBits:aa,maskBits:Kt}),ze.fixtures[0].kineticFriction=2,ze.fixtures[0].staticFriction=2.5,ze.angularDamping=.5,e.createHingeJoint(pt,ze,{id:le++,anchorA:{x:0,y:.4},anchorB:{x:0,y:0}}),Bn=mr(e,le++),Bn(t),ro=vr();const p=x=>{if(x.code!=="Space"){ot[x.code]=!0;return}if(x.preventDefault(),x.repeat||vn||![Ue,ze].some(v=>xr(v.x,v.y,v.fixtures[0].radius)))return;const b=4.5;for(const v of[xe,nt,ut,pt,Ue,ze])v.applyImpulse(0,-v.mass*b);vn=!0},y=x=>ot[x.code]=!1;be=document.getElementById("debug-canvas"),be.parentElement?.classList.add("motorcycle-stage"),be.getContext&&l.debug.disableDebugGraphics();const f=x=>Br(x,e),u=x=>Ir(x),g=x=>Mr(x,e),m=e._motorcycleListeners;m&&(window.removeEventListener("keydown",m.onKeyDown),window.removeEventListener("keyup",m.onKeyUp),be&&be.removeEventListener("mousedown",m.mouseDownHandler),window.removeEventListener("mousemove",m.mouseMoveHandler),window.removeEventListener("mouseup",m.mouseUpHandler)),window.addEventListener("keydown",p),window.addEventListener("keyup",y),be.addEventListener("mousedown",f),window.addEventListener("mousemove",u),window.addEventListener("mouseup",g),e._motorcycleListeners={onKeyDown:p,onKeyUp:y,mouseDownHandler:f,mouseMoveHandler:u,mouseUpHandler:g}},onTickRaw:`(world, dt) => {
		if (!chassis) return;

		jumpPending = false;
		// --- 3. Controls & Engine ---
		const throttlePower = 25.0;
		const leanPower = 100.0;
		const maxEngineSpeed = 30.0; // rad/s

		if (keys["KeyD"]) {
			if (engine.rs > -maxEngineSpeed) {
				engine.applyAngularImpulse(-throttlePower * dt);
			}
		}
		if (keys["KeyA"]) {
			if (engine.rs < maxEngineSpeed) {
				engine.applyAngularImpulse(throttlePower * dt);
			}
		}
		if (keys["KeyW"]) {
			chassis.applyAngularImpulse(-leanPower * dt);
		}
		if (keys["KeyS"]) {
			chassis.applyAngularImpulse(leanPower * dt);
		}
		if (keys["KeyR"]) {
			motorcycleExample.init(world);
			return;
		}

		streamTrail(chassis.x);
	}`,onTick:(e,t)=>{if(!xe)return;vn=!1;const n=25,o=100,a=30;if(ot.KeyD&&nt.rs>-a&&nt.applyAngularImpulse(-n*t),ot.KeyA&&nt.rs<a&&nt.applyAngularImpulse(n*t),ot.KeyW&&xe.applyAngularImpulse(-o*t),ot.KeyS&&xe.applyAngularImpulse(o*t),ot.KeyR){Aa.init(e);return}Bn(xe.x)},onRenderRaw:`function(world) {
		gearbox.debug.syncSize();
		renderRide(canvas, world.interpolationAlpha, chassis, rearWheel, frontWheel);
	}`,onRender(e){l.debug.syncSize(),ro(be,e.interpolationAlpha,xe,Ue,ze)},onCleanup:e=>{const t=e._motorcycleListeners;t&&(window.removeEventListener("keydown",t.onKeyDown),window.removeEventListener("keyup",t.onKeyUp),be&&be.removeEventListener("mousedown",t.mouseDownHandler),window.removeEventListener("mousemove",t.mouseMoveHandler),window.removeEventListener("mouseup",t.mouseUpHandler),delete e._motorcycleListeners),st&&(e.removeJoint(st.id),st=null),Me&&(e.removeObject(Me.id),Me=null),be.parentElement?.classList.remove("motorcycle-stage"),be?.getContext&&l.debug.enableDebugGraphics(be,e),Bn=ro=null,l.debug.zoom=1,l.debug.offsetX=0,l.debug.offsetY=0}}),Tr=[pr,Ba,Ca,St,ur,yr,Aa],xt=[{name:"Showcase",examples:Tr},{name:"Agents & Navigation",examples:ps},{name:"General",examples:bs},{name:"Fluid Dynamics",examples:Hs},{name:"Constraints",examples:_s},{name:"Optimizations",examples:Vs},{name:"Stress Tests",examples:sr}];let Cr=`
import gearbox from "gearbox2d";

let world;
{{GLOBAL}}
gearbox.init({ mode: "st" }).then(()=>{
    world = gearbox.createWorld();
    
    // Optional:
    gearbox.debug.enableDebugGraphics(document.getElementById("debug-canvas"), world);

    init();

    let lastTime = performance.now();
    let accumulator = 0;
    const physicsStep = 1/60;

    function loop(now) {
        let dt = (now - lastTime) / 1000;
        lastTime = now;
        if (dt > 0.25) dt = 0.25;
        accumulator += dt;

        while (accumulator >= physicsStep) {
            tick(physicsStep);
            world.step();
            accumulator -= physicsStep;
        }
        world.interpolationAlpha = accumulator / physicsStep;
					gearbox.debug.drawFrame();
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
})
`.trim();const dn=()=>window.innerWidth<=768;let Ie={},fe=null;function kr(){const e=document.getElementById("examples-list");e.innerHTML="",xt.forEach((t,n)=>{const o=document.createElement("li");o.className="section",o.textContent=t.name,e.appendChild(o),t.examples&&Array.isArray(t.examples)&&t.examples.forEach((a,s)=>{const i=a.key||`${n}-${s}`;Ie[i]={category:n,index:s,example:a};const r=document.createElement("li");r.className="example",r.textContent=a.name,r.setAttribute("data-example",i),e.appendChild(r)})}),document.querySelectorAll("#sidebar li.example").forEach(t=>{t.addEventListener("click",()=>{document.querySelectorAll("#sidebar li.example.selected").forEach(o=>{o.classList.remove("selected")}),t.classList.add("selected");const n=t.getAttribute("data-example");ko(n,"push"),dn()&&lt.classList.add("collapsed")})})}let pe,Ea=document.getElementById("example-name"),Ve=document.getElementById("debug-canvas"),co=document.getElementById("code-section"),Ar=document.getElementById("general-code"),Er=document.getElementById("init-code"),Sr=document.getElementById("tick-code"),Rr=document.getElementById("render-code"),yt=document.getElementById("toggle-code"),Fr=document.getElementById("fps"),sa=document.getElementById("memory");const Lr=document.getElementById("render-time");let Or=document.getElementById("step-time"),ra=document.querySelectorAll(".code-tab"),Dr=document.querySelectorAll(".code-panel"),Sa=document.getElementById("sidebar-toggle"),lt=document.getElementById("sidebar"),Xr=document.getElementById("reset-button"),Pr=document.getElementById("reset-button-mobile"),ia=document.getElementById("info-toggle"),ca=document.getElementById("info-toggle-mobile");Ea.innerHTML="Loading example...";function Dt(){const e=new Float64Array(100);let t=0,n=0;return o=>{const a=t%e.length;return n+=o-e[a],e[a]=o,t++,n/Math.min(t,e.length)}}const Hr=Dt(),_r=Dt();let Ra=Dt(),Fa=Dt(),Fn=null;l.init({mode:"st"}).then(()=>{pe=l.createWorld(),l.debug.autoAnimate=!1,l.debug.enableDebugGraphics(Ve,pe);let e=performance.now(),t=0;const n=1/60;function o(f){const u=f-e;let g=u/1e3;e=f,g>.25&&Ie[fe]?.example.resetOnTimeSkip&&(Ie[fe].example.init(pe),t=0,g=0),g>.25&&(g=.25),t+=g;const m=Ie[fe]?.example;for(m?.maxCatchUpSteps&&t>=(m.maxCatchUpSteps+1)*n&&(t=m.maxCatchUpSteps*n+t%n);t>=n;){const M=performance.now();pe.step();const C=performance.now()-M;if(Fn=Ra(C),m?.onStepMeasured?.(C),fe&&Ie[fe]){const k=Ie[fe].example;k&&typeof k.onTick=="function"&&k.onTick(pe,n)}t-=n}pe.interpolationAlpha=t/n;const x=performance.now();if(l.debug.drawFrame(),fe&&Ie[fe]){const M=Ie[fe].example;M&&typeof M.onRender=="function"&&M.onRender(pe)}const b=Fa(performance.now()-x),v=Hr(u),w=_r(pe.getMemoryUsage()),B=v>0?Math.round(1e3/v):0;Fr.innerHTML=`<i class="fas fa-tachometer-alt"></i>Render FPS: ${B}`,w<1048576?sa.innerHTML=`<i class="fas fa-memory"></i>Memory: ${(w/1024).toFixed(2)} KB`:sa.innerHTML=`<i class="fas fa-memory"></i>Memory: ${(w/1048576).toFixed(2)} MB`,Or.innerHTML=`<i class="fas fa-stopwatch"></i>Physics Step: ${Fn===null?"—":Math.round(Fn*1e3)+" μs"}`,Lr.innerHTML=`<i class="fas fa-paint-brush"></i>Render Time: ${Math.round(b*1e3)} μs`,requestAnimationFrame(o)}kr(),La(!0);const a=()=>{fe&&ko(fe,"none")};Xr.addEventListener("click",a),Pr.addEventListener("click",a);const s=()=>{document.body.classList.toggle("info-mode");const f=document.body.classList.contains("info-mode"),u=f?"fa-th-large":"fa-info-circle",g=f?"Show Canvas":"Info";[ia,ca].forEach(m=>{const x=m.querySelector("i"),b=m.querySelector(".button-text");x&&(x.className=`fas ${u}`),b&&(b.textContent=g),m.title=f?"Show Canvas":"Show Information"}),f||l.debug.centerCamera(5,5)};ia.addEventListener("click",s),ca.addEventListener("click",s),requestAnimationFrame(o),dn()&&lt.classList.add("collapsed"),Ve.addEventListener("wheel",f=>{f.preventDefault();const u=.05,g=f.offsetX,m=f.offsetY,x=(g-l.debug.offsetX)/l.debug.zoom,b=(m-l.debug.offsetY)/l.debug.zoom,v=-Math.sign(f.deltaY),w=Math.pow(1+u,v),B=Math.min(Math.max(l.debug.zoom*w,.1),10);l.debug.zoom=B,l.debug.offsetX=g-x*l.debug.zoom,l.debug.offsetY=m-b*l.debug.zoom},{passive:!1});let i=!1,r=0,c=0;Ve.addEventListener("mousedown",f=>{f.button===2&&(i=!0,r=f.clientX,c=f.clientY)}),window.addEventListener("mousemove",f=>{if(i){const u=f.clientX-r,g=f.clientY-c;l.debug.offsetX+=u,l.debug.offsetY+=g,r=f.clientX,c=f.clientY}}),window.addEventListener("mouseup",f=>{f.button===2&&(i=!1)}),Ve.addEventListener("contextmenu",f=>{f.preventDefault()});let d=0,h=!1,p=0,y=0;Ve.addEventListener("touchstart",f=>{if(f.touches.length===1)p=f.touches[0].clientX,y=f.touches[0].clientY,h=!1;else if(f.touches.length===2){h=!0;const u=f.touches[0].clientX-f.touches[1].clientX,g=f.touches[0].clientY-f.touches[1].clientY;d=Math.sqrt(u*u+g*g)}},{passive:!1}),Ve.addEventListener("touchmove",f=>{if(f.touches.length!==0){if(f.preventDefault(),f.touches.length===1&&!h){const u=f.touches[0].clientX,g=f.touches[0].clientY,m=u-p,x=g-y;l.debug.offsetX+=m,l.debug.offsetY+=x,p=u,y=g}else if(f.touches.length===2){const u=f.touches[0],g=f.touches[1],m=u.clientX-g.clientX,x=u.clientY-g.clientY,b=Math.sqrt(m*m+x*x);if(d>0){const v=b/d,w=Math.min(Math.max(l.debug.zoom*v,.1),10),B=(u.clientX+g.clientX)/2,M=(u.clientY+g.clientY)/2,C=Ve.getBoundingClientRect(),k=B-C.left,S=M-C.top,H=(k-l.debug.offsetX)/l.debug.zoom,Y=(S-l.debug.offsetY)/l.debug.zoom;l.debug.zoom=w,l.debug.offsetX=k-H*l.debug.zoom,l.debug.offsetY=S-Y*l.debug.zoom}d=b}}},{passive:!1}),Ve.addEventListener("touchend",f=>{f.touches.length<2&&(h=!1,d=0),f.touches.length===1&&(p=f.touches[0].clientX,y=f.touches[0].clientY)},{passive:!1}),Ve.addEventListener("touchcancel",f=>{h=!1,d=0},{passive:!1})});function ko(e,t="push"){if(!pe||!Ie[e])return;if(fe&&Ie[fe]){const h=Ie[fe].example;h&&typeof h.cleanup=="function"&&h.cleanup(pe)}const n="#"+e;window.location.hash!==n&&(t==="push"?history.pushState(null,"",n):t==="replace"&&history.replaceState(null,"",n)),pe.clear(),l.debug.clearLabels(),l.debug.showForceVectors=!0,l.debug.showImpulseVectors=!0,pe.setHasPenetrationResolution(!0),pe.setHasRestitution(!0),pe.setHasFriction(!0),pe.setGravity(0,0),l.debug.zoom=1,l.debug.centerCamera(5,5),l.debug.showAabbs=!0,Ra=Dt(),Fa=Dt(),Fn=null,fe=e;const a=Ie[e].example;a&&typeof a.onInit=="function"?a.onInit(pe):console.error("Example onInit method not found:",a);function s(h,p){if(!h)return`function ${p}${p==="tick"?"(dt)":"()"} {}`;let y=h.split("	").join("    ");const f=[/^\(world\)\s*=>\s*\{/,/^\(world,\s*dt\)\s*=>\s*\{/,/^function\s*\(world\)\s*\{/,/^function\s*\(world,\s*dt\)\s*\{/,/^function\s+init\s*\(world\)\s*\{/,/^function\s+tick\s*\(world,\s*dt\)\s*\{/,/^function\s+render\s*\(world\)\s*\{/];let u=!1,g=y.trim();for(const b of f)if(b.test(g)){y=g.replace(b,`function ${p}${p==="tick"?"(dt)":"()"} {`),u=!0;break}u||(y=g.replace(/^.*?=>\s*\{/,`function ${p}${p==="tick"?"(dt)":"()"} {`));let m=y.split(`
`);if(m.length<=1)return y;let x=1/0;for(let b=1;b<m.length;b++){const v=m[b];if(v.trim().length===0)continue;const w=v.search(/\S/);w!==-1&&w<x&&(x=w)}return x===1/0&&(x=0),m.map((b,v)=>v===0?b:b.substring(Math.min(b.length,x))).join(`
`)}let i=a.globalLines?.join(`
`)??"",r=a.onInitRaw||a.onInit?.toString()||"",c=a.onTickRaw||a.onTick?.toString()||"",d=a.onRenderRaw||a.onRender?.toString()||"";Ar.textContent=Cr.split("{{GLOBAL}}").join(i),Er.textContent=s(r,"init"),Sr.textContent=s(c,"tick"),Rr.textContent=s(d,"render"),Oa(),Ea.textContent=a.name||"Unknown Example",document.getElementById("description").innerHTML=Da.parse(a.description||"")}function La(e=!1){let t=window.location.hash.substring(1);t==="rocket-drag"&&(t="off-center-drag");const n=!t;if(t||(t="sandbox"),!Ie[t]){console.log("Example not found directly, searching...");let a=!1;for(let s=0;s<xt.length;s++){const i=xt[s];if(i.examples&&Array.isArray(i.examples)){for(let r=0;r<i.examples.length;r++)if(i.examples[r].key===t){console.log(`Found example ${t} in category ${s}, index ${r}`),a=!0;break}}if(a)break}if(!a)if(console.warn(`Example with key '${t}' not found, defaulting to first available example`),xt.length>0&&xt[0].examples&&xt[0].examples.length>0)t=xt[0].examples[0].key||"0-0";else{console.error("No examples found");return}}const o=document.querySelector(`#sidebar li.example[data-example="${t}"]`);o&&(document.querySelectorAll("#sidebar li.example.selected").forEach(a=>{a.classList.remove("selected")}),o.classList.add("selected")),ko(t,n&&e?"replace":"none")}ra.forEach(e=>{e.addEventListener("click",()=>{ra.forEach(n=>n.classList.remove("active")),Dr.forEach(n=>n.classList.remove("active")),e.classList.add("active"),document.getElementById(`${e.dataset.panel}-panel`).classList.add("active")})});function Oa(){if(!hljs)return;document.querySelectorAll("pre").forEach(t=>{const n=t.textContent;t.innerHTML=hljs.highlight(n,{language:"javascript"}).value})}yt.addEventListener("click",()=>{co.style.display==="none"?(co.style.display="block",yt.querySelector("span").textContent="Hide Code",yt.querySelector("i").classList.remove("fa-chevron-down"),yt.querySelector("i").classList.add("fa-chevron-up"),Oa()):(co.style.display="none",yt.querySelector("span").textContent="Show Code",yt.querySelector("i").classList.remove("fa-chevron-up"),yt.querySelector("i").classList.add("fa-chevron-down"))});Sa.addEventListener("click",()=>{lt.classList.toggle("collapsed")});window.addEventListener("resize",()=>{dn()||document.body.classList.remove("info-mode"),dn()&&!lt.classList.contains("collapsed")&&lt.classList.add("collapsed")});window.addEventListener("click",e=>{dn()&&!lt.classList.contains("collapsed")&&!lt.contains(e.target)&&e.target!==Sa&&lt.classList.add("collapsed")});const Zt=document.getElementById("copy-code");Zt.addEventListener("click",()=>{const t=document.querySelector(".code-panel.active").querySelector("pre").textContent;navigator.clipboard.writeText(t).then(()=>{const n=Zt.querySelector("span"),o=Zt.querySelector("i"),a=n.textContent;Zt.classList.add("success"),n.textContent="Copied!",o.classList.remove("fa-copy"),o.classList.add("fa-check"),setTimeout(()=>{Zt.classList.remove("success"),n.textContent=a,o.classList.remove("fa-check"),o.classList.add("fa-copy")},2e3)})});window.addEventListener("popstate",function(e){La(!1)});

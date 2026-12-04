#include "collision-solver.h"
#include "fixture.h"
#include "world.h"
#include "body.h"
#include "spatial-query.h"

bool CollisionSolver::terrainContainsCentre(const Fixture* terrain, const Fixture* actor) const {
    QueryShape s;
    actor->getQueryShape(s);
    Vec2 centre = s.a;
    if (s.kind == QueryShape::CAPSULE) centre=(s.a+s.b)*0.5f;
    if (s.kind == QueryShape::POLY) {
        centre=Vec2(0,0);
        for (int i=0;i<s.n;++i) centre=centre+s.v[i];
        centre=centre*(1.0f/s.n);
    }
    // If the actor is inside this solid union, every overlapping filled
    // triangle takes its normal volume path, including its internal faces.
    std::vector<BvhNode*> leaves;
    world.bvh.query(Aabb(centre,centre),leaves);
    for (auto* leaf : leaves) {
        auto* f=static_cast<Fixture*>(leaf->data);
        if (f->terrainFaces && f->body==terrain->body && f->testPoint(centre.x,centre.y)) {
            return true;
        }
    }
    return false;
}

bool CollisionSolver::terrainContacts(const Fixture* terrain, const Fixture* actor) {
    const float r=terrain->body->getRotation(), c=std::cos(r), sn=std::sin(r);
    const Vec2 offset(terrain->body->getX()+c*terrain->getLocalX()-sn*terrain->getLocalY(),
                      terrain->body->getY()+sn*terrain->getLocalX()+c*terrain->getLocalY());
    const float angle=r+terrain->getLocalR(), ca=std::cos(angle), sa=std::sin(angle);
    bool contact=false;
    for (unsigned i=0;i<terrain->terrainFaces->size();++i) {
        Vec2 points[4];
        for (int j=0;j<4;++j) {
            const auto p=(*terrain->terrainFaces)[i][j];
            points[j]=offset+Vec2(ca*p.x-sa*p.y,sa*p.x+ca*p.y);
        }
        contact=terrainFace(terrain,actor,points,i)||contact;
    }
    return contact;
}

bool CollisionSolver::terrainFace(const Fixture* edge, const Fixture* actor, const Vec2* vertices, int face) {
    const Vec2 a=vertices[1], b=vertices[2];
    const Vec2 tangent=(b-a).normalize(), outward(tangent.y,-tangent.x);
    const float length=(b-a).magnitude();
    QueryShape s;
    actor->getQueryShape(s);
    const int ia=edge->body->worldIndex, ib=actor->body->worldIndex;
    auto emit=[&](Vec2 p,Vec2 n,float depth,int feature){
        Vec2 rel=contactVelocity(ib,p)-contactVelocity(ia,p);
        if (!reachesContact(depth,rel.dot(n))) return false;
        ContactID key; key.features.indexA=face; key.features.indexB=feature; key.features.typeA=1;
        collisions.push_back({true,p,n,depth,_indexA,_indexB,rel,0.0f,key});
        return true;
    };
    auto disc=[&](Vec2 c,float radius,int feature){
        if ((c-a).dot(outward)<0) return false;
        float u=(c-a).dot(tangent);
        if (u>=0 && u<length) {
            float height=(c-a).dot(outward);
            return emit(c-outward*radius,outward,radius-height,feature);
        }
        // Only the outgoing edge owns a convex corner's Voronoi region.
        // Reject points projecting onto the preceding face or in a concavity.
        if (u>=length) return false;
        Vec2 prev=a-vertices[0], offset=c-a;
        if (prev.cross(tangent)<=0 || offset.dot(prev)<0) return false;
        float distance=offset.magnitude();
        Vec2 normal=distance>0?offset*(1.0f/distance):outward;
        return emit(c-normal*radius,normal,radius-distance,feature);
    };
    if (s.kind==QueryShape::DISC) return disc(s.a,s.r,0);
    if (s.kind==QueryShape::CAPSULE) {
        const Vec2 spine=s.b-s.a;
        const float spineSquared=spine.magnitudeSquared();
        if (spineSquared==0.0f) return disc(s.a,s.r,0);
        // Clip the incident straight side to this finite reference face.
        // Treat the overlap as a face pair when its height variation fits
        // the solver's contact slop. Otherwise resolve the closest features.
        const float du=spine.dot(tangent);
        if (du!=0.0f) {
            Vec2 side=Vec2(spine.y,-spine.x).normalize();
            if (side.dot(outward)>0.0f) side=side*(-1.0f);
            const Vec2 start=s.a+side*s.r;
            const float u=(start-a).dot(tangent);
            const float t0=-u/du, t1=(length-u)/du;
            const float lo=std::max(0.0f,std::min(t0,t1));
            const float hi=std::min(1.0f,std::max(t0,t1));
            if (lo<hi && std::abs(spine.dot(outward))*(hi-lo)<=PENETRATION_SLOP &&
                std::abs(spine.dot(outward))<=std::abs(du) &&
                ((s.a+s.b)*0.5f-a).dot(outward)>=0.0f) {
                const Vec2 p=start+spine*lo, q=start+spine*hi;
                const bool left=emit(p,outward,-(p-a).dot(outward),3);
                const bool right=emit(q,outward,-(q-a).dot(outward),4);
                if (left||right) return true;
            }
        }
        const bool first=disc(s.a,s.r,0);
        const bool second=disc(s.b,s.r,1);
        // End against face is handled by disc(). The complementary feature
        // pair is a convex terrain vertex against the open capsule spine.
        const Vec2 incoming=a-vertices[0];
        const float t=(a-s.a).dot(spine)/spineSquared;
        if (t<=0.0f || t>=1.0f || incoming.cross(tangent)<=0.0f) return first||second;
        const Vec2 offset=s.a+spine*t-a;
        if (offset.dot(incoming)<0.0f || offset.dot(tangent)>0.0f) return first||second;
        const float distance=offset.magnitude();
        const Vec2 normal=distance>0.0f?offset*(1.0f/distance):outward;
        const bool side=emit(a,normal,s.r-distance,2);
        return first||second||side;
    }
    Vec2 center(0,0);
    for (int i=0;i<s.n;++i) center=center+s.v[i]*(1.0f/s.n);
    if ((center-a).dot(outward)<0) return false;
    // Clip the incident polygon face to the finite reference edge.
    int incident=0;
    float smallest=2.0f;
    for (int i=0;i<s.n;++i) {
        Vec2 side=(s.v[(i+1)%s.n]-s.v[i]).normalize();
        float dot=Vec2(side.y,-side.x).dot(outward);
        if(dot<smallest){smallest=dot;incident=i;}
    }
    Vec2 from=s.v[incident], to=s.v[(incident+1)%s.n];
    float u=(from-a).dot(tangent),du=(to-from).dot(tangent);
    float lo=0,hi=1;
    if(std::abs(du)<1e-8f){
        if(u<0 || u>=length) return false;
    } else {
        float t0=-u/du,t1=(length-u)/du;
        lo=std::max(lo,std::min(t0,t1));hi=std::min(hi,std::max(t0,t1));
        if(lo>hi) return false;
    }
    Vec2 p=from+(to-from)*lo, q=from+(to-from)*hi;
    bool first=emit(p,outward,-(p-a).dot(outward),incident);
    bool second=hi>lo && emit(q,outward,-(q-a).dot(outward),incident+32);
    return first || second;
}

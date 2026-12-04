// Site-only bindings for the spring-chain benchmark. Task callbacks follow the Box2D benchmark.
#include <box2d/box2d.h>
#include <emscripten.h>
#ifdef __EMSCRIPTEN_PTHREADS__
#include "TaskScheduler_c.h"
#include <deque>
#endif
#include <vector>

namespace {
b2WorldId world;
std::vector<b2BodyId> bodies;
#ifdef __EMSCRIPTEN_PTHREADS__
struct Job {
    enkiTaskSet* set;
    b2TaskCallback* callback;
    void* context;
};
enkiTaskScheduler* scheduler;
std::deque<Job> jobs; // enki holds pointers to entries until the step completes.
size_t used;

void execute(uint32_t start, uint32_t end, uint32_t worker, void* arg) {
    auto* job = static_cast<Job*>(arg);
    job->callback(start, end, worker, job->context);
}

void* enqueue(b2TaskCallback* callback, int count, int minRange, void* context, void*) {
    if (used == jobs.size()) jobs.push_back({enkiCreateTaskSet(scheduler, execute), nullptr, nullptr});
    Job& job = jobs[used++];
    job.callback = callback;
    job.context = context;
    enkiAddTaskSetMinRange(scheduler, job.set, &job, count, minRange);
    return job.set;
}

void finish(void* handle, void*) {
    enkiWaitForTaskSet(scheduler, static_cast<enkiTaskSet*>(handle));
}
#endif
}

extern "C" {
EMSCRIPTEN_KEEPALIVE void resetWorld() {
#ifdef __EMSCRIPTEN_PTHREADS__
    if (!scheduler) {
        scheduler = enkiNewTaskScheduler();
        auto config = enkiGetTaskSchedulerConfig(scheduler);
        config.numTaskThreadsToCreate = 4;
        enkiInitTaskSchedulerWithConfig(scheduler, config);
    }
#endif
    if (b2World_IsValid(world)) b2DestroyWorld(world);
    bodies.clear();
    auto def = b2DefaultWorldDef();
    def.gravity = {0, 0};
#ifdef __EMSCRIPTEN_PTHREADS__
    def.workerCount = 5; // enki worker indices include the calling thread at index zero.
    def.enqueueTask = enqueue;
    def.finishTask = finish;
#endif
    world = b2CreateWorld(&def);
}

EMSCRIPTEN_KEEPALIVE void setGravity(float x, float y) { b2World_SetGravity(world, {x, y}); }

EMSCRIPTEN_KEEPALIVE int addCircle(float x, float y, float radius, float mass, float vx, float vy) {
    auto def = b2DefaultBodyDef();
    def.type = b2_dynamicBody;
    def.position = {x, y};
    def.linearVelocity = {vx, vy};
    def.enableSleep = false;
    auto body = b2CreateBody(world, &def);
    auto shape = b2DefaultShapeDef();
    shape.density = mass / (B2_PI * radius * radius);
    b2Circle circle = {{0, 0}, radius};
    b2CreateCircleShape(body, &shape, &circle);
    bodies.push_back(body);
    return static_cast<int>(bodies.size() - 1);
}

EMSCRIPTEN_KEEPALIVE void addSpring(int a, int b, float length, float hz, float damping) {
    auto def = b2DefaultDistanceJointDef();
    def.bodyIdA = bodies.at(a);
    def.bodyIdB = bodies.at(b);
    def.length = length;
    def.enableSpring = true;
    def.hertz = hz;
    def.dampingRatio = damping;
    b2CreateDistanceJoint(world, &def);
}

EMSCRIPTEN_KEEPALIVE void stepWorld(float dt) {
#ifdef __EMSCRIPTEN_PTHREADS__
    used = 0;
#endif
    b2World_Step(world, dt, 1);
}
EMSCRIPTEN_KEEPALIVE float bodyX(int i) { return b2Body_GetPosition(bodies[i]).x; }
EMSCRIPTEN_KEEPALIVE float bodyY(int i) { return b2Body_GetPosition(bodies[i]).y; }
}

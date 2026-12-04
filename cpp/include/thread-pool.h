#ifndef THREAD_POOL_H
#define THREAD_POOL_H

#include <vector>
#include <utility>
#include <queue>
#include <memory>
#include <thread>
#include <mutex>
#include <condition_variable>
#include <future>
#include <functional>
#include <stdexcept>

class ThreadPool {
public:
    ThreadPool(size_t threads);
    ~ThreadPool();

    void enqueueJob(std::function<void()> job);
    template<class F, class... Args>
    auto enqueue(F&& f, Args&&... args) -> std::future<typename std::invoke_result<F, Args...>::type>;

#ifdef GEARBOX_BROWSER_BENCH
    unsigned completedTasks = 0; // Read only after wait(), while workers are idle.
#endif

    size_t workerCount() const { return workers.size(); }

    // Wait until all tasks in the queue are completed
    void wait();

private:
    // Need to keep track of threads so we can join them
    std::vector<std::thread> workers;
    // The task queue
    std::queue<std::function<void()>> tasks;
    
    // Synchronization
    std::mutex queue_mutex;
    std::condition_variable condition;
    std::condition_variable wait_condition;
    
    bool stop;
    size_t active_tasks;
    std::exception_ptr jobError;
};

// The constructor just launches some amount of workers
inline ThreadPool::ThreadPool(size_t threads)
    : stop(false), active_tasks(0)
{
    for(size_t i = 0; i < threads; ++i) {
        workers.emplace_back(
            [this] {
                for(;;) {
                    std::function<void()> task;

                    {
                        std::unique_lock<std::mutex> lock(this->queue_mutex);
                        this->condition.wait(lock,
                            [this]{ return this->stop || !this->tasks.empty(); });
                        
                        if(this->stop && this->tasks.empty())
                            return;

                        task = std::move(this->tasks.front());
                        this->tasks.pop();
                        ++this->active_tasks;
                    }

                    std::exception_ptr error;
                    try {
                        task();
                    } catch (...) {
                        error = std::current_exception();
                    }

                    {
                        std::unique_lock<std::mutex> lock(this->queue_mutex);
#ifdef GEARBOX_BROWSER_BENCH
                        ++completedTasks;
#endif
                        if (error && !jobError) jobError = error;
                        --this->active_tasks;
                        if(this->tasks.empty() && this->active_tasks == 0) {
                            this->wait_condition.notify_all();
                        }
                    }
                }
            }
        );
    }
}

// Add new work item to the pool
template<class F, class... Args>
auto ThreadPool::enqueue(F&& f, Args&&... args) -> std::future<typename std::invoke_result<F, Args...>::type> {
    using return_type = typename std::invoke_result<F, Args...>::type;

    auto task = std::make_shared< std::packaged_task<return_type()> >(
            std::bind(std::forward<F>(f), std::forward<Args>(args)...)
        );
        
    std::future<return_type> res = task->get_future();
    enqueueJob([task] { (*task)(); });
    return res;
}

inline void ThreadPool::enqueueJob(std::function<void()> job) {
    {
        std::lock_guard<std::mutex> lock(queue_mutex);
        if (stop) throw std::runtime_error("enqueue on stopped ThreadPool");
        tasks.emplace(std::move(job));
    }
    condition.notify_one();
}

inline void ThreadPool::wait() {
    std::unique_lock<std::mutex> lock(queue_mutex);
    wait_condition.wait(lock, [this]{ 
        return this->tasks.empty() && this->active_tasks == 0;
    });
    if (jobError) {
        auto error = std::exchange(jobError, {});
        lock.unlock();
        std::rethrow_exception(error);
    }
}

// The destructor joins all threads
inline ThreadPool::~ThreadPool() {
    {
        std::unique_lock<std::mutex> lock(queue_mutex);
        stop = true;
    }
    condition.notify_all();
    for(std::thread &worker: workers) {
        worker.join();
    }
}

#endif // THREAD_POOL_H

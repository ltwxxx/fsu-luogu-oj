/*
 * Lightweight local OJ execution runner for macOS / POSIX.
 * Usage:
 *   runner <time_limit_ms> <mem_limit_kb> <stdin_path> <stdout_path> <stderr_path> <meta_out_path> -- <cmd> [args...]
 *
 * Captures exact wall time, CPU time, peak RSS memory (KB), exit status, signal, and timeout.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>
#include <sys/time.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static uint64_t now_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000ULL + (uint64_t)(ts.tv_nsec / 1000000ULL);
}

int main(int argc, char **argv) {
    if (argc < 9 || strcmp(argv[7], "--") != 0) {
        fprintf(stderr, "Usage: runner <time_ms> <mem_kb> <in> <out> <err> <meta> -- <cmd> [args...]\n");
        return 2;
    }

    int time_limit_ms = atoi(argv[1]);
    long mem_limit_kb = atol(argv[2]);
    const char *in_path = argv[3];
    const char *out_path = argv[4];
    const char *err_path = argv[5];
    const char *meta_path = argv[6];
    char **cmd_argv = &argv[8];

    if (time_limit_ms < 50) time_limit_ms = 50;
    if (mem_limit_kb < 16384) mem_limit_kb = 16384;

    uint64_t start_ms = now_ms();
    pid_t pid = fork();
    if (pid < 0) {
        perror("fork");
        return 3;
    }

    if (pid == 0) {
        // Put child in its own process group so timeout kills all descendants.
        setpgid(0, 0);

        int fd_in = open(in_path, O_RDONLY);
        int fd_out = open(out_path, O_WRONLY | O_CREAT | O_TRUNC, 0644);
        int fd_err = open(err_path, O_WRONLY | O_CREAT | O_TRUNC, 0644);
        if (fd_in < 0 || fd_out < 0 || fd_err < 0) {
            _exit(125);
        }
        dup2(fd_in, STDIN_FILENO);
        dup2(fd_out, STDOUT_FILENO);
        dup2(fd_err, STDERR_FILENO);
        close(fd_in);
        close(fd_out);
        close(fd_err);

        // Limit file output size to 16 MB to prevent runaway output loops.
        struct rlimit fsize_lim;
        fsize_lim.rlim_cur = 16ULL * 1024ULL * 1024ULL;
        fsize_lim.rlim_max = 16ULL * 1024ULL * 1024ULL;
        setrlimit(RLIMIT_FSIZE, &fsize_lim);

        // Disable core dumps to prevent disk bloat on segfaults.
        struct rlimit core_lim = {0, 0};
        setrlimit(RLIMIT_CORE, &core_lim);

        // Cap open file descriptors per child process.
        struct rlimit nofile_lim = {64, 64};
        setrlimit(RLIMIT_NOFILE, &nofile_lim);

        // Set generous CPU limit slightly above wall limit as a safety net.
        struct rlimit cpu_lim;
        rlim_t cpu_sec = (rlim_t)((time_limit_ms + 1999) / 1000) + 1;
        cpu_lim.rlim_cur = cpu_sec;
        cpu_lim.rlim_max = cpu_sec + 1;
        setrlimit(RLIMIT_CPU, &cpu_lim);

        execvp(cmd_argv[0], cmd_argv);
        _exit(127);
    }

    // Ensure child process group is set on parent side too.
    setpgid(pid, pid);

    int status = 0;
    struct rusage ru;
    memset(&ru, 0, sizeof(ru));
    int timed_out = 0;
    int wait_res = 0;

    while (1) {
        wait_res = wait4(pid, &status, WNOHANG, &ru);
        if (wait_res == pid) {
            break;
        }
        if (wait_res < 0) {
            if (errno == EINTR) continue;
            break;
        }
        uint64_t elapsed = now_ms() - start_ms;
        if ((int)elapsed > time_limit_ms) {
            timed_out = 1;
            kill(-pid, SIGKILL);
            kill(pid, SIGKILL);
            wait4(pid, &status, 0, &ru);
            break;
        }
        usleep(2000); // 2ms polling granularity
    }

    uint64_t wall_ms = now_ms() - start_ms;
    long cpu_ms = (long)(ru.ru_utime.tv_sec * 1000 + ru.ru_utime.tv_usec / 1000 +
                         ru.ru_stime.tv_sec * 1000 + ru.ru_stime.tv_usec / 1000);
#ifdef __APPLE__
    long max_rss_kb = (long)(ru.ru_maxrss / 1024L);
#else
    long max_rss_kb = (long)(ru.ru_maxrss);
#endif

    int exit_code = -1;
    int term_sig = 0;
    if (WIFEXITED(status)) {
        exit_code = WEXITSTATUS(status);
    } else if (WIFSIGNALED(status)) {
        term_sig = WTERMSIG(status);
    }

    int mle = (!timed_out && max_rss_kb > mem_limit_kb) ? 1 : 0;

    FILE *mf = fopen(meta_path, "w");
    if (mf) {
        fprintf(mf,
                "{\"exitCode\":%d,\"signal\":%d,\"timedOut\":%s,\"mle\":%s,\"wallMs\":%llu,\"cpuMs\":%ld,\"maxRssKb\":%ld}\n",
                exit_code,
                term_sig,
                timed_out ? "true" : "false",
                mle ? "true" : "false",
                (unsigned long long)wall_ms,
                cpu_ms,
                max_rss_kb);
        fclose(mf);
    }
    return 0;
}

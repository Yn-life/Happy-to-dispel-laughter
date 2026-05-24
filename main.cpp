// main.cpp
// 简单的控制台版“开心消消乐”（消除类三消游戏）
// 编译：g++ -std=c++17 -O2 main.cpp -o happy

#include <bits/stdc++.h>
using namespace std;

const int W = 8;
const int H = 8;
const int COLORS = 6;

using Board = vector<vector<int>>;
mt19937 rng((unsigned)chrono::high_resolution_clock::now().time_since_epoch().count());

char gemChar(int g){
    if (g<=0) return '.';
    return char('A' + (g-1) % 26);
}

int randGem(){ return uniform_int_distribution<int>(1, COLORS)(rng); }

void printBoard(const Board &b, int score){
    cout << "分数: " << score << "    (输入: x1 y1 x2 y2，坐标从1开始；输入 0 0 0 0 退出)\n";
    cout << "   ";
    for(int x=0;x<W;x++) cout << (x+1) << ' ';
    cout << '\n';
    for(int y=0;y<H;y++){
        cout << (y+1<10? " ":"") << y+1 << " ";
        for(int x=0;x<W;x++){
            cout << gemChar(b[y][x]) << ' ';
        }
        cout << '\n';
    }
}

Board makeEmpty(){
    return Board(H, vector<int>(W, 0));
}

bool hasMatches(const Board &b){
    // detect any 3+ in row/col
    for(int y=0;y<H;y++){
        int run=1;
        for(int x=1;x<W;x++){
            if (b[y][x]!=0 && b[y][x]==b[y][x-1]) run++; else run=1;
            if (run>=3) return true;
        }
    }
    for(int x=0;x<W;x++){
        int run=1;
        for(int y=1;y<H;y++){
            if (b[y][x]!=0 && b[y][x]==b[y-1][x]) run++; else run=1;
            if (run>=3) return true;
        }
    }
    return false;
}

void initBoard(Board &b){
    for(int y=0;y<H;y++){
        for(int x=0;x<W;x++){
            do{
                b[y][x]=randGem();
                // avoid creating match at placement
                bool bad=false;
                if (x>=2 && b[y][x]==b[y][x-1] && b[y][x]==b[y][x-2]) bad=true;
                if (y>=2 && b[y][x]==b[y-1][x] && b[y][x]==b[y-2][x]) bad=true;
                if (!bad) break;
            } while(true);
        }
    }
}

int removeMatches(Board &b){
    vector<vector<char>> mark(H, vector<char>(W, 0));
    // rows
    for(int y=0;y<H;y++){
        int run=1;
        for(int x=1;x<=W;x++){
            if (x<W && b[y][x]!=0 && b[y][x]==b[y][x-1]) run++;
            else{
                if (run>=3){
                    for(int k=0;k<run;k++) mark[y][x-1-k]=1;
                }
                run=1;
            }
        }
    }
    // cols
    for(int x=0;x<W;x++){
        int run=1;
        for(int y=1;y<=H;y++){
            if (y<H && b[y][x]!=0 && b[y][x]==b[y-1][x]) run++;
            else{
                if (run>=3){
                    for(int k=0;k<run;k++) mark[y-1-k][x]=1;
                }
                run=1;
            }
        }
    }
    int removed=0;
    for(int y=0;y<H;y++){
        for(int x=0;x<W;x++){
            if (mark[y][x]){
                b[y][x]=0;
                removed++;
            }
        }
    }
    return removed;
}

void collapse(Board &b){
    for(int x=0;x<W;x++){
        int write = H-1;
        for(int y=H-1;y>=0;y--){
            if (b[y][x]!=0){
                b[write][x]=b[y][x];
                write--;
            }
        }
        for(int y=write;y>=0;y--) b[y][x]=0;
    }
}

void refill(Board &b){
    for(int y=0;y<H;y++){
        for(int x=0;x<W;x++){
            if (b[y][x]==0) b[y][x]=randGem();
        }
    }
}

bool inBounds(int x,int y){ return x>=0 && x<W && y>=0 && y<H; }

int main(){
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    Board board = makeEmpty();
    initBoard(board);
    int score = 0;

    while(true){
        printBoard(board, score);
        int x1,y1,x2,y2;
        if(!(cin>>x1>>y1>>x2>>y2)) break;
        if (x1==0 && y1==0 && x2==0 && y2==0) break;
        // convert to 0-based
        x1--; y1--; x2--; y2--;
        if (!inBounds(x1,y1) || !inBounds(x2,y2)){
            cout << "坐标越界。\n";
            continue;
        }
        int dx = abs(x1-x2), dy = abs(y1-y2);
        if (!((dx==1 && dy==0) || (dx==0 && dy==1))){
            cout << "只能交换相邻两个方块。\n";
            continue;
        }
        swap(board[y1][x1], board[y2][x2]);
        int removed = removeMatches(board);
        if (removed==0){
            swap(board[y1][x1], board[y2][x2]);
            cout << "无消除，交换被撤销。\n";
            continue;
        }
        // 连锁处理
        while(removed>0){
            score += removed * 10;
            collapse(board);
            refill(board);
            // 给玩家一点视觉反馈
            printBoard(board, score);
            this_thread::sleep_for(chrono::milliseconds(150));
            removed = removeMatches(board);
        }
    }

    cout << "游戏结束。最终得分: " << score << "\n";
    return 0;
}